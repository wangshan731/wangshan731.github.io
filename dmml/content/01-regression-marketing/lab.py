# %% [markdown]
# # Lab 1: Which marketing channel drives sales?
# **Case:** BrightMart, a 4-region retail chain, spends about $90k a week on TV, social and search ads.
# The CMO wants to know what each extra $1k in each channel returns in sales, and how to reallocate next quarter's budget.
#
# In this lab you will: explore the data, fit a **linear regression**, interpret coefficients, and test the model on weeks it has never seen.

# %%
import pandas as pd
import numpy as np
import matplotlib.pyplot as plt

df = pd.read_csv("marketing_spend.csv", parse_dates=["week_start"])
print(df.shape)
df.head()

# %% [markdown]
# ## 1. Explore the data
# Always start by looking. Summary statistics tell you ranges and spot errors; plots show relationships.

# %%
df.describe().round(2)

# %%
fig, axes = plt.subplots(1, 3, figsize=(12, 3.5), sharey=True)
for ax, col in zip(axes, ["tv_spend_k", "social_spend_k", "search_spend_k"]):
    ax.scatter(df[col], df["sales_k"], s=8, alpha=0.4)
    ax.set_xlabel(col)
axes[0].set_ylabel("sales_k")
fig.suptitle("Weekly sales vs. spend by channel")
plt.tight_layout()
plt.show()

# %% [markdown]
# ## 2. Split into training and test sets
# We train on the first two years and test on the most recent year. Using time order (not a random shuffle) mimics
# how the model will really be used: predicting the future from the past.

# %%
features = ["tv_spend_k", "social_spend_k", "search_spend_k", "price_index", "promo_week", "holiday_week"]
X = pd.get_dummies(df[features + ["region"]], columns=["region"], drop_first=True, dtype=int)
y = df["sales_k"]

train = df["week_start"] < "2025-01-01"
X_train, X_test = X[train], X[~train]
y_train, y_test = y[train], y[~train]
print("train weeks:", len(X_train), " test weeks:", len(X_test))

# %% [markdown]
# ## 3. Fit a linear regression
# The model assumes  sales = b0 + b1·TV + b2·Social + ... + error, and picks the b's that minimize squared error.

# %%
from sklearn.linear_model import LinearRegression

model = LinearRegression()
model.fit(X_train, y_train)

coefs = pd.Series(model.coef_, index=X.columns).round(2)
print("Intercept:", round(model.intercept_, 1))
coefs

# %% [markdown]
# **Interpretation:** each coefficient is the expected change in weekly sales ($k) for a one-unit change in that
# feature, holding the others fixed. Which channel returns the most sales per $1k?

# %% [markdown]
# ## 4. Evaluate on unseen weeks

# %%
from sklearn.metrics import r2_score, mean_absolute_error

pred = model.predict(X_test)
print(f"Test R^2: {r2_score(y_test, pred):.3f}")
print(f"Test MAE: {mean_absolute_error(y_test, pred):.1f} $k per week")

fig, ax = plt.subplots(figsize=(5, 5))
ax.scatter(y_test, pred, s=10, alpha=0.5)
lims = [y_test.min(), y_test.max()]
ax.plot(lims, lims, "k--", lw=1)
ax.set_xlabel("Actual sales ($k)")
ax.set_ylabel("Predicted sales ($k)")
ax.set_title("Predicted vs. actual (test year)")
plt.show()

# %% [markdown]
# ## 5. What-if: reallocate the budget
# Move $10k a week from TV to search and compare the predicted sales. Try your own scenarios!

# %%
scenario = X_test.copy()
shift = 10
scenario["tv_spend_k"] = (scenario["tv_spend_k"] - shift).clip(lower=0)
scenario["search_spend_k"] = scenario["search_spend_k"] + shift
lift = model.predict(scenario).sum() - pred.sum()
print(f"Predicted extra sales over the test year: ${lift:,.0f}k")

# %% [markdown]
# ## Your turn
# 1. Remove `price_index` from the features. How do R² and the coefficients change?
# 2. The trend in the data is not in the model. Add a `week_number` feature and see if the test error drops.
# 3. Write two sentences to the CMO recommending a budget split, and name one limitation of this analysis.
