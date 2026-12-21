// Generated from content/01-regression-marketing/lab.py by tools/build_materials.py.
window.LAB = {
 "datasets": [
  "marketing_spend.csv"
 ],
 "cells": [
  {
   "type": "markdown",
   "source": "# Lab 1: Which marketing channel drives sales?\n**Case:** BrightMart, a 4-region retail chain, spends about $90k a week on TV, social and search ads.\nThe CMO wants to know what each extra $1k in each channel returns in sales, and how to reallocate next quarter's budget.\n\nIn this lab you will: explore the data, fit a **linear regression**, interpret coefficients, and test the model on weeks it has never seen."
  },
  {
   "type": "code",
   "source": "import pandas as pd\nimport numpy as np\nimport matplotlib.pyplot as plt\n\ndf = pd.read_csv(\"marketing_spend.csv\", parse_dates=[\"week_start\"])\nprint(df.shape)\ndf.head()"
  },
  {
   "type": "markdown",
   "source": "## 1. Explore the data\nAlways start by looking. Summary statistics tell you ranges and spot errors; plots show relationships."
  },
  {
   "type": "code",
   "source": "df.describe().round(2)"
  },
  {
   "type": "code",
   "source": "fig, axes = plt.subplots(1, 3, figsize=(12, 3.5), sharey=True)\nfor ax, col in zip(axes, [\"tv_spend_k\", \"social_spend_k\", \"search_spend_k\"]):\n    ax.scatter(df[col], df[\"sales_k\"], s=8, alpha=0.4)\n    ax.set_xlabel(col)\naxes[0].set_ylabel(\"sales_k\")\nfig.suptitle(\"Weekly sales vs. spend by channel\")\nplt.tight_layout()\nplt.show()"
  },
  {
   "type": "markdown",
   "source": "## 2. Split into training and test sets\nWe train on the first two years and test on the most recent year. Using time order (not a random shuffle) mimics\nhow the model will really be used: predicting the future from the past."
  },
  {
   "type": "code",
   "source": "features = [\"tv_spend_k\", \"social_spend_k\", \"search_spend_k\", \"price_index\", \"promo_week\", \"holiday_week\"]\nX = pd.get_dummies(df[features + [\"region\"]], columns=[\"region\"], drop_first=True, dtype=int)\ny = df[\"sales_k\"]\n\ntrain = df[\"week_start\"] < \"2025-01-01\"\nX_train, X_test = X[train], X[~train]\ny_train, y_test = y[train], y[~train]\nprint(\"train weeks:\", len(X_train), \" test weeks:\", len(X_test))"
  },
  {
   "type": "markdown",
   "source": "## 3. Fit a linear regression\nThe model assumes  sales = b0 + b1\u00b7TV + b2\u00b7Social + ... + error, and picks the b's that minimize squared error."
  },
  {
   "type": "code",
   "source": "from sklearn.linear_model import LinearRegression\n\nmodel = LinearRegression()\nmodel.fit(X_train, y_train)\n\ncoefs = pd.Series(model.coef_, index=X.columns).round(2)\nprint(\"Intercept:\", round(model.intercept_, 1))\ncoefs"
  },
  {
   "type": "markdown",
   "source": "**Interpretation:** each coefficient is the expected change in weekly sales ($k) for a one-unit change in that\nfeature, holding the others fixed. Which channel returns the most sales per $1k?"
  },
  {
   "type": "markdown",
   "source": "## 4. Evaluate on unseen weeks"
  },
  {
   "type": "code",
   "source": "from sklearn.metrics import r2_score, mean_absolute_error\n\npred = model.predict(X_test)\nprint(f\"Test R^2: {r2_score(y_test, pred):.3f}\")\nprint(f\"Test MAE: {mean_absolute_error(y_test, pred):.1f} $k per week\")\n\nfig, ax = plt.subplots(figsize=(5, 5))\nax.scatter(y_test, pred, s=10, alpha=0.5)\nlims = [y_test.min(), y_test.max()]\nax.plot(lims, lims, \"k--\", lw=1)\nax.set_xlabel(\"Actual sales ($k)\")\nax.set_ylabel(\"Predicted sales ($k)\")\nax.set_title(\"Predicted vs. actual (test year)\")\nplt.show()"
  },
  {
   "type": "markdown",
   "source": "## 5. What-if: reallocate the budget\nMove $10k a week from TV to search and compare the predicted sales. Try your own scenarios!"
  },
  {
   "type": "code",
   "source": "scenario = X_test.copy()\nshift = 10\nscenario[\"tv_spend_k\"] = (scenario[\"tv_spend_k\"] - shift).clip(lower=0)\nscenario[\"search_spend_k\"] = scenario[\"search_spend_k\"] + shift\nlift = model.predict(scenario).sum() - pred.sum()\nprint(f\"Predicted extra sales over the test year: ${lift:,.0f}k\")"
  },
  {
   "type": "markdown",
   "source": "## Your turn\n1. Remove `price_index` from the features. How do R\u00b2 and the coefficients change?\n2. The trend in the data is not in the model. Add a `week_number` feature and see if the test error drops.\n3. Write two sentences to the CMO recommending a budget split, and name one limitation of this analysis."
  }
 ]
};
