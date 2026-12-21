// Generated from content/02-classification-churn/lab.py by tools/build_materials.py.
window.LAB = {
 "datasets": [
  "telecom_churn.csv"
 ],
 "cells": [
  {
   "type": "markdown",
   "source": "# Lab 2: Who is about to cancel?\n**Case:** ConnectCo, a subscription telecom provider, loses about a third of its customers each year.\nThe retention team can call customers and offer a discount, but calls cost money. They want a list of who to call.\n\nIn this lab you will: explore churn drivers, fit a **logistic regression** classifier, read a confusion matrix,\nand choose a decision threshold using the business costs."
  },
  {
   "type": "code",
   "source": "import pandas as pd\nimport numpy as np\nimport matplotlib.pyplot as plt\n\ndf = pd.read_csv(\"telecom_churn.csv\")\nprint(df.shape)\nprint(f\"Overall churn rate: {df['churned'].mean():.1%}\")\ndf.head()"
  },
  {
   "type": "markdown",
   "source": "## 1. Explore churn drivers"
  },
  {
   "type": "code",
   "source": "fig, axes = plt.subplots(1, 3, figsize=(12, 3.5))\nfor ax, col in zip(axes, [\"contract\", \"internet_service\", \"payment_method\"]):\n    rate = df.groupby(col)[\"churned\"].mean().sort_values()\n    ax.barh(rate.index, rate.values)\n    ax.set_title(f\"Churn rate by {col}\")\n    ax.set_xlim(0, 0.7)\nplt.tight_layout()\nplt.show()"
  },
  {
   "type": "code",
   "source": "fig, ax = plt.subplots(figsize=(6, 3.5))\nfor label, grp in df.groupby(\"churned\"):\n    ax.hist(grp[\"tenure_months\"], bins=24, alpha=0.6, label=\"churned\" if label else \"stayed\")\nax.set_xlabel(\"Tenure (months)\")\nax.legend()\nplt.show()"
  },
  {
   "type": "markdown",
   "source": "## 2. Prepare features and split\nCategorical columns become 0/1 dummy columns. We hold out 25% of customers for testing, keeping the churn rate\nequal in both parts (`stratify`)."
  },
  {
   "type": "code",
   "source": "from sklearn.model_selection import train_test_split\n\nX = pd.get_dummies(df.drop(columns=[\"customer_id\", \"churned\"]), drop_first=True, dtype=int)\ny = df[\"churned\"]\nX_train, X_test, y_train, y_test = train_test_split(X, y, test_size=0.25, stratify=y, random_state=42)\nprint(X_train.shape, X_test.shape)"
  },
  {
   "type": "markdown",
   "source": "## 3. Fit a logistic regression\nLogistic regression predicts a **probability** of churn. Scaling the numeric features first makes the\ncoefficients comparable."
  },
  {
   "type": "code",
   "source": "from sklearn.pipeline import make_pipeline\nfrom sklearn.preprocessing import StandardScaler\nfrom sklearn.linear_model import LogisticRegression\n\nclf = make_pipeline(StandardScaler(), LogisticRegression(max_iter=1000))\nclf.fit(X_train, y_train)\n\ncoefs = pd.Series(clf[-1].coef_[0], index=X.columns).sort_values()\ncoefs.plot.barh(figsize=(6, 4), title=\"Standardized coefficients (+ means more likely to churn)\")\nplt.tight_layout()\nplt.show()"
  },
  {
   "type": "markdown",
   "source": "## 4. Evaluate: accuracy is not enough"
  },
  {
   "type": "code",
   "source": "from sklearn.metrics import confusion_matrix, ConfusionMatrixDisplay, classification_report, roc_auc_score\n\nproba = clf.predict_proba(X_test)[:, 1]\npred = (proba >= 0.5).astype(int)\nprint(classification_report(y_test, pred, target_names=[\"stayed\", \"churned\"]))\nprint(f\"ROC AUC: {roc_auc_score(y_test, proba):.3f}\")\nConfusionMatrixDisplay(confusion_matrix(y_test, pred), display_labels=[\"stayed\", \"churned\"]).plot(cmap=\"Blues\")\nplt.show()"
  },
  {
   "type": "markdown",
   "source": "## 5. Pick a threshold that maximizes profit\nAssume a retention call plus discount costs **$40**, and saving a customer who would have churned is worth **$300**\n(the call works 50% of the time). Which probability cut-off makes the most money?"
  },
  {
   "type": "code",
   "source": "CALL_COST, SAVED_VALUE, SUCCESS_RATE = 40, 300, 0.5\n\nthresholds = np.linspace(0.05, 0.95, 91)\nprofits = []\nfor t in thresholds:\n    called = proba >= t\n    true_churners_called = (called & (y_test.values == 1)).sum()\n    profits.append(true_churners_called * SUCCESS_RATE * SAVED_VALUE - called.sum() * CALL_COST)\n\nbest = thresholds[int(np.argmax(profits))]\nplt.plot(thresholds, profits)\nplt.axvline(best, color=\"k\", ls=\"--\")\nplt.xlabel(\"Call customers with churn probability >=\")\nplt.ylabel(\"Campaign profit on test set ($)\")\nplt.title(f\"Best threshold = {best:.2f}\")\nplt.show()"
  },
  {
   "type": "markdown",
   "source": "## Your turn\n1. Change `CALL_COST` to $100. What happens to the best threshold, and why?\n2. Replace `LogisticRegression` with `DecisionTreeClassifier(max_depth=4)`. Does AUC improve?\n3. Which three customer features would you tell the retention team to watch? Justify with the coefficients."
  }
 ]
};
