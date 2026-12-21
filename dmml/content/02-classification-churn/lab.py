# %% [markdown]
# # Lab 2: Who is about to cancel?
# **Case:** ConnectCo, a subscription telecom provider, loses about a third of its customers each year.
# The retention team can call customers and offer a discount, but calls cost money. They want a list of who to call.
#
# In this lab you will: explore churn drivers, fit a **logistic regression** classifier, read a confusion matrix,
# and choose a decision threshold using the business costs.

# %%
import pandas as pd
import numpy as np
import matplotlib.pyplot as plt

df = pd.read_csv("telecom_churn.csv")
print(df.shape)
print(f"Overall churn rate: {df['churned'].mean():.1%}")
df.head()

# %% [markdown]
# ## 1. Explore churn drivers

# %%
fig, axes = plt.subplots(1, 3, figsize=(12, 3.5))
for ax, col in zip(axes, ["contract", "internet_service", "payment_method"]):
    rate = df.groupby(col)["churned"].mean().sort_values()
    ax.barh(rate.index, rate.values)
    ax.set_title(f"Churn rate by {col}")
    ax.set_xlim(0, 0.7)
plt.tight_layout()
plt.show()

# %%
fig, ax = plt.subplots(figsize=(6, 3.5))
for label, grp in df.groupby("churned"):
    ax.hist(grp["tenure_months"], bins=24, alpha=0.6, label="churned" if label else "stayed")
ax.set_xlabel("Tenure (months)")
ax.legend()
plt.show()

# %% [markdown]
# ## 2. Prepare features and split
# Categorical columns become 0/1 dummy columns. We hold out 25% of customers for testing, keeping the churn rate
# equal in both parts (`stratify`).

# %%
from sklearn.model_selection import train_test_split

X = pd.get_dummies(df.drop(columns=["customer_id", "churned"]), drop_first=True, dtype=int)
y = df["churned"]
X_train, X_test, y_train, y_test = train_test_split(X, y, test_size=0.25, stratify=y, random_state=42)
print(X_train.shape, X_test.shape)

# %% [markdown]
# ## 3. Fit a logistic regression
# Logistic regression predicts a **probability** of churn. Scaling the numeric features first makes the
# coefficients comparable.

# %%
from sklearn.pipeline import make_pipeline
from sklearn.preprocessing import StandardScaler
from sklearn.linear_model import LogisticRegression

clf = make_pipeline(StandardScaler(), LogisticRegression(max_iter=1000))
clf.fit(X_train, y_train)

coefs = pd.Series(clf[-1].coef_[0], index=X.columns).sort_values()
coefs.plot.barh(figsize=(6, 4), title="Standardized coefficients (+ means more likely to churn)")
plt.tight_layout()
plt.show()

# %% [markdown]
# ## 4. Evaluate: accuracy is not enough

# %%
from sklearn.metrics import confusion_matrix, ConfusionMatrixDisplay, classification_report, roc_auc_score

proba = clf.predict_proba(X_test)[:, 1]
pred = (proba >= 0.5).astype(int)
print(classification_report(y_test, pred, target_names=["stayed", "churned"]))
print(f"ROC AUC: {roc_auc_score(y_test, proba):.3f}")
ConfusionMatrixDisplay(confusion_matrix(y_test, pred), display_labels=["stayed", "churned"]).plot(cmap="Blues")
plt.show()

# %% [markdown]
# ## 5. Pick a threshold that maximizes profit
# Assume a retention call plus discount costs **$40**, and saving a customer who would have churned is worth **$300**
# (the call works 50% of the time). Which probability cut-off makes the most money?

# %%
CALL_COST, SAVED_VALUE, SUCCESS_RATE = 40, 300, 0.5

thresholds = np.linspace(0.05, 0.95, 91)
profits = []
for t in thresholds:
    called = proba >= t
    true_churners_called = (called & (y_test.values == 1)).sum()
    profits.append(true_churners_called * SUCCESS_RATE * SAVED_VALUE - called.sum() * CALL_COST)

best = thresholds[int(np.argmax(profits))]
plt.plot(thresholds, profits)
plt.axvline(best, color="k", ls="--")
plt.xlabel("Call customers with churn probability >=")
plt.ylabel("Campaign profit on test set ($)")
plt.title(f"Best threshold = {best:.2f}")
plt.show()

# %% [markdown]
# ## Your turn
# 1. Change `CALL_COST` to $100. What happens to the best threshold, and why?
# 2. Replace `LogisticRegression` with `DecisionTreeClassifier(max_depth=4)`. Does AUC improve?
# 3. Which three customer features would you tell the retention team to watch? Justify with the coefficients.
