# %% [markdown]
# # Lab 3: Can a tree predict a Supreme Court vote?
# **Case:** a litigation-analytics firm wants to forecast how U.S. Supreme Court Justice John Paul Stevens will vote
# on a case, using only facts known before the hearing: the issue, the parties, the lower court and its ideological
# direction. `Reverse = 1` means Stevens voted to **reverse** the lower court's decision.
#
# In this lab you will: build a **classification tree (CART)**, read it like a set of business rules, tune it with
# **cross-validation**, and compare it with **random forests** and **boosting**.

# %%
import pandas as pd
import numpy as np
import matplotlib.pyplot as plt

stevens = pd.read_csv("stevens.csv")
print(stevens.shape)
print(f"Share of cases Stevens voted to reverse: {stevens['Reverse'].mean():.1%}")
stevens.head()

# %% [markdown]
# ## 1. Explore the cases
# Does the ideological direction of the lower court's decision matter?

# %%
fig, axes = plt.subplots(1, 2, figsize=(12, 4))
stevens.groupby("LowerCourt")["Reverse"].mean().plot.bar(ax=axes[0], rot=0, title="Reverse rate by lower-court direction")
stevens.groupby("Issue")["Reverse"].mean().sort_values().plot.barh(ax=axes[1], title="Reverse rate by issue")
plt.tight_layout()
plt.show()

# %% [markdown]
# ## 2. Prepare the data
# scikit-learn needs numbers, so each category becomes a 0/1 dummy column. `Docket` is just a case ID, so we drop it.
# We keep 30% of cases aside as a test set.

# %%
from sklearn.model_selection import train_test_split

X = pd.get_dummies(stevens.drop(columns=["Docket", "Reverse"]), columns=["Term", "Circuit", "Issue", "Petitioner", "Respondent", "LowerCourt"], dtype=int)
y = stevens["Reverse"]
X_train, X_test, y_train, y_test = train_test_split(X, y, test_size=0.3, stratify=y, random_state=3000)
print(X_train.shape, X_test.shape)
print(f"Baseline (always predict 'reverse') test accuracy: {(y_test == 1).mean():.3f}")

# %% [markdown]
# ## 3. Grow a classification tree
# A tree asks a sequence of yes/no questions. `min_samples_leaf=5` stops it from creating tiny leaves that memorize
# individual cases. Each box shows the question, how many training cases reach it, and the class split.

# %%
from sklearn.tree import DecisionTreeClassifier, plot_tree
from sklearn.metrics import accuracy_score, roc_auc_score

cart = DecisionTreeClassifier(min_samples_leaf=5, random_state=100).fit(X_train, y_train)
print(f"Leaves: {cart.get_n_leaves()}  depth: {cart.get_depth()}")
print(f"Test accuracy: {accuracy_score(y_test, cart.predict(X_test)):.3f}")
print(f"Test AUC:      {roc_auc_score(y_test, cart.predict_proba(X_test)[:, 1]):.3f}")

plt.figure(figsize=(16, 7))
plot_tree(cart, max_depth=3, feature_names=list(X.columns), class_names=["affirm", "reverse"], filled=True, fontsize=8)
plt.title("Top 3 levels of the tree")
plt.show()

# %% [markdown]
# ## 4. Tune the tree with cross-validation
# A big tree fits the training cases well but may not generalize. `min_impurity_decrease` is a penalty: a split is
# only made if it improves purity by at least that much. We let 5-fold **cross-validation** on the training set pick it.

# %%
from sklearn.model_selection import GridSearchCV, StratifiedKFold

grid = GridSearchCV(
    DecisionTreeClassifier(min_samples_leaf=5, random_state=100),
    param_grid={"min_impurity_decrease": np.arange(0, 0.05, 0.0025)},
    scoring="accuracy",
    cv=StratifiedKFold(n_splits=5, shuffle=True, random_state=33),
).fit(X_train, y_train)

res = pd.DataFrame(grid.cv_results_)
plt.plot(res["param_min_impurity_decrease"].astype(float), res["mean_test_score"], marker="o")
plt.xlabel("min_impurity_decrease (bigger = simpler tree)")
plt.ylabel("Cross-validated accuracy")
plt.show()

best_tree = grid.best_estimator_
print(f"Best min_impurity_decrease: {grid.best_params_['min_impurity_decrease']:.4f}   leaves: {best_tree.get_n_leaves()}")
print(f"Test accuracy of tuned tree: {best_tree.score(X_test, y_test):.3f}")

# %%
plt.figure(figsize=(10, 5))
plot_tree(best_tree, feature_names=list(X.columns), class_names=["affirm", "reverse"], filled=True, fontsize=9)
plt.title("Tuned tree")
plt.show()

# %% [markdown]
# The tuned tree is much simpler, and often more accurate on new cases. Can you state it as a one-sentence rule?
#
# ## 5. Random forest: many trees vote
# A random forest grows hundreds of trees, each on a bootstrap sample of cases and a random subset of features,
# and averages their votes. It usually predicts better but is harder to explain.

# %%
from sklearn.ensemble import RandomForestClassifier

forest = RandomForestClassifier(n_estimators=200, min_samples_leaf=5, random_state=100).fit(X_train, y_train)
print(f"Random forest test accuracy: {forest.score(X_test, y_test):.3f}")

importance = pd.Series(forest.feature_importances_, index=X.columns).sort_values().tail(10)
importance.plot.barh(figsize=(6, 4), title="Top 10 features in the forest")
plt.tight_layout()
plt.show()

# %% [markdown]
# ## 6. Boosting and a model comparison
# **Boosting** builds trees one after another, each one focusing on the cases the previous trees got wrong.

# %%
from sklearn.ensemble import AdaBoostClassifier, GradientBoostingClassifier

models = {
    "Baseline (always reverse)": None,
    "CART (min_samples_leaf=5)": cart,
    "CART tuned by CV": best_tree,
    "Random forest": forest,
    "AdaBoost": AdaBoostClassifier(n_estimators=100, learning_rate=0.1, random_state=100).fit(X_train, y_train),
    "Gradient boosting": GradientBoostingClassifier(n_estimators=100, learning_rate=0.05, max_depth=2, random_state=100).fit(X_train, y_train),
}
rows = []
for name, m in models.items():
    if m is None:
        rows.append({"model": name, "accuracy": (y_test == 1).mean(), "AUC": 0.5})
    else:
        rows.append({"model": name, "accuracy": m.score(X_test, y_test), "AUC": roc_auc_score(y_test, m.predict_proba(X_test)[:, 1])})
pd.DataFrame(rows).set_index("model").round(3)

# %% [markdown]
# ## Your turn
# 1. Replace `min_impurity_decrease` in the grid with `max_depth` from 1 to 10. Which depth wins, and is the tree the same?
# 2. Change `random_state` in `train_test_split` to 1, 2 and 3. How stable is each model's accuracy? What does that say about a 170-case test set?
# 3. A client asks for a model they can audit. Which model would you give them and why?
