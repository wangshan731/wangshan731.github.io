// Generated from content/02-classification-churn/lab.zh.py by tools/build_materials.py.
window.LAB = {
 "datasets": [
  "telecom_churn.csv"
 ],
 "cells": [
  {
   "type": "markdown",
   "source": "# 实验 2：谁即将流失？\n**案例：** ConnectCo 是一家订阅制电信运营商，每年流失约三分之一的客户。\n客户挽留团队可以给客户打电话并提供折扣，但每通电话都有成本。他们需要一份“该给谁打电话”的名单。\n\n在本实验中，你将：探索导致流失的因素，拟合**逻辑回归**分类器，解读混淆矩阵，并根据业务成本选择决策阈值。"
  },
  {
   "type": "code",
   "source": "import pandas as pd\nimport numpy as np\nimport matplotlib.pyplot as plt\n\ndf = pd.read_csv(\"telecom_churn.csv\")\nprint(df.shape)\nprint(f\"Overall churn rate: {df['churned'].mean():.1%}\")\ndf.head()"
  },
  {
   "type": "markdown",
   "source": "## 1. 探索流失的影响因素"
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
   "source": "## 2. 准备特征并划分数据\n类别变量转换为 0/1 虚拟变量。我们留出 25% 的客户作为测试集，并保持两部分的流失率一致（`stratify`）。"
  },
  {
   "type": "code",
   "source": "from sklearn.model_selection import train_test_split\n\nX = pd.get_dummies(df.drop(columns=[\"customer_id\", \"churned\"]), drop_first=True, dtype=int)\ny = df[\"churned\"]\nX_train, X_test, y_train, y_test = train_test_split(X, y, test_size=0.25, stratify=y, random_state=42)\nprint(X_train.shape, X_test.shape)"
  },
  {
   "type": "markdown",
   "source": "## 3. 拟合逻辑回归\n逻辑回归预测的是流失的**概率**。先对数值特征做标准化，可以让各系数之间具有可比性。"
  },
  {
   "type": "code",
   "source": "from sklearn.pipeline import make_pipeline\nfrom sklearn.preprocessing import StandardScaler\nfrom sklearn.linear_model import LogisticRegression\n\nclf = make_pipeline(StandardScaler(), LogisticRegression(max_iter=1000))\nclf.fit(X_train, y_train)\n\ncoefs = pd.Series(clf[-1].coef_[0], index=X.columns).sort_values()\ncoefs.plot.barh(figsize=(6, 4), title=\"Standardized coefficients (+ means more likely to churn)\")\nplt.tight_layout()\nplt.show()"
  },
  {
   "type": "markdown",
   "source": "## 4. 评估：只看准确率是不够的"
  },
  {
   "type": "code",
   "source": "from sklearn.metrics import confusion_matrix, ConfusionMatrixDisplay, classification_report, roc_auc_score\n\nproba = clf.predict_proba(X_test)[:, 1]\npred = (proba >= 0.5).astype(int)\nprint(classification_report(y_test, pred, target_names=[\"stayed\", \"churned\"]))\nprint(f\"ROC AUC: {roc_auc_score(y_test, proba):.3f}\")\nConfusionMatrixDisplay(confusion_matrix(y_test, pred), display_labels=[\"stayed\", \"churned\"]).plot(cmap=\"Blues\")\nplt.show()"
  },
  {
   "type": "markdown",
   "source": "## 5. 选择利润最大化的阈值\n假设一次挽留电话加折扣的成本为 **40 美元**，挽留住一位本会流失的客户价值 **300 美元**（电话成功率为 50%）。\n哪个概率阈值能赚最多的钱？"
  },
  {
   "type": "code",
   "source": "CALL_COST, SAVED_VALUE, SUCCESS_RATE = 40, 300, 0.5\n\nthresholds = np.linspace(0.05, 0.95, 91)\nprofits = []\nfor t in thresholds:\n    called = proba >= t\n    true_churners_called = (called & (y_test.values == 1)).sum()\n    profits.append(true_churners_called * SUCCESS_RATE * SAVED_VALUE - called.sum() * CALL_COST)\n\nbest = thresholds[int(np.argmax(profits))]\nplt.plot(thresholds, profits)\nplt.axvline(best, color=\"k\", ls=\"--\")\nplt.xlabel(\"Call customers with churn probability >=\")\nplt.ylabel(\"Campaign profit on test set ($)\")\nplt.title(f\"Best threshold = {best:.2f}\")\nplt.show()"
  },
  {
   "type": "markdown",
   "source": "## 动手练习\n1. 把 `CALL_COST` 改为 100 美元。最佳阈值如何变化？为什么？\n2. 把 `LogisticRegression` 换成 `DecisionTreeClassifier(max_depth=4)`。AUC 有提高吗？\n3. 你会建议挽留团队重点关注哪三个客户特征？请用回归系数说明理由。"
  }
 ]
};
