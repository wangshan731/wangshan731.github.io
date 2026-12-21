# %% [markdown]
# # Lab 4: Spotting poor-quality care with support vector machines
# **Case:** a health insurer wants to flag diabetes patients who may be receiving **poor-quality care**, so its
# care-management nurses can intervene early. Doctors reviewed 131 patients' claims records and labeled each one
# (`PoorCare = 1` for poor care). Can a model learn to flag them from claims data alone?
#
# In this lab you will: train **support vector machines (SVMs)**, see how the **kernel**, `C` and `gamma` change the
# decision boundary, tune them with cross-validation, and compare with logistic regression from Module 2.

# %%
import pandas as pd
import numpy as np
import matplotlib.pyplot as plt

quality = pd.read_csv("quality_of_care.csv")
print(quality.shape)
print(quality["PoorCare"].value_counts())
quality.head()

# %% [markdown]
# ## 1. Baseline and a first look
# The simplest model predicts the most common outcome (good care) for everyone. That baseline is the bar to beat.

# %%
baseline = 1 - quality["PoorCare"].mean()
print(f"Baseline accuracy (predict 'good care' for everyone): {baseline:.1%}")

fig, ax = plt.subplots(figsize=(6, 5))
for label, color, name in [(0, "tab:green", "good care"), (1, "tab:red", "poor care")]:
    d = quality[quality["PoorCare"] == label]
    ax.scatter(d["OfficeVisits"], d["Narcotics"], c=color, label=name, alpha=0.7, edgecolor="k")
ax.set_xlabel("Office visits")
ax.set_ylabel("Narcotics prescribed")
ax.legend()
plt.show()

# %% [markdown]
# ## 2. Split and scale
# SVMs measure distances, so features must be on the same scale. `MinMaxScaler` maps each feature to 0 to 1.
# We fit the scaler on the training data only, so no information leaks from the test set.

# %%
from sklearn.model_selection import train_test_split
from sklearn.preprocessing import MinMaxScaler

features = ["OfficeVisits", "Narcotics"]
X_train0, X_test0, y_train, y_test = train_test_split(
    quality[features], quality["PoorCare"], test_size=0.3, stratify=quality["PoorCare"], random_state=10)
scaler = MinMaxScaler().fit(X_train0)
X_train, X_test = scaler.transform(X_train0), scaler.transform(X_test0)
print(X_train.shape, X_test.shape)

# %% [markdown]
# ## 3. Draw decision boundaries
# A helper function colors the regions where the model predicts good care (green) and poor care (red).
# Compare a **linear** SVM with **RBF-kernel** SVMs. `C` controls how much the model is punished for misclassified
# training points (big C = tighter fit); `gamma` controls how wiggly the RBF boundary can be.

# %%
from sklearn.svm import SVC

def plot_boundary(model, ax, title):
    xx, yy = np.meshgrid(np.linspace(-0.05, 1.05, 200), np.linspace(-0.05, 1.05, 200))
    zz = model.predict(np.c_[xx.ravel(), yy.ravel()]).reshape(xx.shape)
    ax.contourf(xx, yy, zz, levels=[-0.5, 0.5, 1.5], colors=["#d8f0dd", "#f6d5d5"])
    ax.scatter(X_train[:, 0], X_train[:, 1], c=np.where(y_train == 1, "tab:red", "tab:green"), edgecolor="k", s=25)
    ax.set_title(title, fontsize=10)
    ax.set_xlabel("Office visits (scaled)")
    ax.set_ylabel("Narcotics (scaled)")

settings = [("linear", 10, "scale"), ("rbf", 1, 5), ("rbf", 100, 5), ("rbf", 100, 50)]
fig, axes = plt.subplots(1, 4, figsize=(18, 4.2))
for ax, (kernel, C, gamma) in zip(axes, settings):
    m = SVC(kernel=kernel, C=C, gamma=gamma).fit(X_train, y_train)
    plot_boundary(m, ax, f"kernel={kernel}, C={C}, gamma={gamma}\ntrain acc={m.score(X_train, y_train):.2f}")
plt.tight_layout()
plt.show()

# %% [markdown]
# Which boundary would you trust on new patients? The rightmost one fits the training data best, but is it learning
# a real pattern or memorizing individual patients?
#
# ## 4. Tune with cross-validation

# %%
from sklearn.model_selection import GridSearchCV, StratifiedKFold

param_grid = [
    {"kernel": ["linear"], "C": [0.5, 1, 10, 100]},
    {"kernel": ["poly"], "C": [0.5, 1, 10, 100], "degree": [2, 3]},
    {"kernel": ["rbf"], "C": [0.5, 1, 10, 100], "gamma": [0.3, 0.5, 1, 3, 5]},
]
search = GridSearchCV(SVC(), param_grid,
                      cv=StratifiedKFold(5, shuffle=True, random_state=1)).fit(X_train, y_train)
print("Best settings:", search.best_params_)
print(f"Cross-validated accuracy: {search.best_score_:.3f}")

fig, ax = plt.subplots(figsize=(5, 4.5))
plot_boundary(search.best_estimator_, ax, "Best SVM from cross-validation")
plt.show()

# %% [markdown]
# ## 5. Test it, and compare with logistic regression

# %%
from sklearn.linear_model import LogisticRegression
from sklearn.metrics import confusion_matrix, roc_auc_score

logit = LogisticRegression().fit(X_train, y_train)
for name, m in [("Best SVM", search.best_estimator_), ("Logistic regression", logit)]:
    pred = m.predict(X_test)
    score = m.decision_function(X_test)  # a ranking score; AUC only needs the ranking
    tn, fp, fn, tp = confusion_matrix(y_test, pred).ravel()
    print(f"{name:20s} accuracy={m.score(X_test, y_test):.3f}  AUC={roc_auc_score(y_test, score):.3f}"
          f"  caught {tp} of {tp + fn} poor-care patients, {fp} false alarms")
print(f"Baseline accuracy on test set: {(y_test == 0).mean():.3f}")

# %% [markdown]
# With only 131 patients, differences between models are small and noisy. For the insurer, **sensitivity**
# (catching poor-care patients) may matter more than overall accuracy.
#
# ## Your turn
# 1. Add `ProviderCount` and `TotalVisits` to `features`. You can't draw the boundary any more, but does test AUC improve?
# 2. Set `class_weight="balanced"` in `SVC`. How many more poor-care patients are caught, and at what cost in false alarms?
# 3. A nurse can review 10 patients a week. How would you use the model's scores to choose them?
