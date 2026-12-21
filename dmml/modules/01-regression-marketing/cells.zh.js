// Generated from content/01-regression-marketing/lab.zh.py by tools/build_materials.py.
window.LAB = {
 "datasets": [
  "marketing_spend.csv"
 ],
 "cells": [
  {
   "type": "markdown",
   "source": "# 实验 1：哪个营销渠道最能带动销售？\n**案例：** BrightMart 是一家在 4 个地区经营的零售连锁企业，每周在电视、社交媒体和搜索广告上投入约 9 万美元。\n首席营销官（CMO）想知道：每个渠道每多投入 1 千美元能带来多少销售额？下个季度的预算应该如何重新分配？\n\n在本实验中，你将：探索数据，拟合**线性回归**模型，解释回归系数，并在模型从未见过的周数据上检验模型。"
  },
  {
   "type": "code",
   "source": "import pandas as pd\nimport numpy as np\nimport matplotlib.pyplot as plt\n\ndf = pd.read_csv(\"marketing_spend.csv\", parse_dates=[\"week_start\"])\nprint(df.shape)\ndf.head()"
  },
  {
   "type": "markdown",
   "source": "## 1. 探索数据\n先看数据。描述性统计能告诉你各变量的取值范围并发现错误，图表能展示变量之间的关系。"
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
   "source": "## 2. 划分训练集和测试集\n我们用前两年的数据训练模型，用最近一年的数据测试。按时间顺序划分（而不是随机打乱）更接近模型的真实用法：\n用过去预测未来。"
  },
  {
   "type": "code",
   "source": "features = [\"tv_spend_k\", \"social_spend_k\", \"search_spend_k\", \"price_index\", \"promo_week\", \"holiday_week\"]\nX = pd.get_dummies(df[features + [\"region\"]], columns=[\"region\"], drop_first=True, dtype=int)\ny = df[\"sales_k\"]\n\ntrain = df[\"week_start\"] < \"2025-01-01\"\nX_train, X_test = X[train], X[~train]\ny_train, y_test = y[train], y[~train]\nprint(\"train weeks:\", len(X_train), \" test weeks:\", len(X_test))"
  },
  {
   "type": "markdown",
   "source": "## 3. 拟合线性回归\n模型假设：销售额 = b0 + b1·电视 + b2·社交 + ... + 误差，并选择使误差平方和最小的系数 b。"
  },
  {
   "type": "code",
   "source": "from sklearn.linear_model import LinearRegression\n\nmodel = LinearRegression()\nmodel.fit(X_train, y_train)\n\ncoefs = pd.Series(model.coef_, index=X.columns).round(2)\nprint(\"Intercept:\", round(model.intercept_, 1))\ncoefs"
  },
  {
   "type": "markdown",
   "source": "**解读：** 每个系数表示在其他变量不变时，该变量增加一个单位，每周销售额（千美元）的预期变化。\n哪个渠道每投入 1 千美元带来的销售额最多？"
  },
  {
   "type": "markdown",
   "source": "## 4. 在未见过的周数据上评估"
  },
  {
   "type": "code",
   "source": "from sklearn.metrics import r2_score, mean_absolute_error\n\npred = model.predict(X_test)\nprint(f\"Test R^2: {r2_score(y_test, pred):.3f}\")\nprint(f\"Test MAE: {mean_absolute_error(y_test, pred):.1f} $k per week\")\n\nfig, ax = plt.subplots(figsize=(5, 5))\nax.scatter(y_test, pred, s=10, alpha=0.5)\nlims = [y_test.min(), y_test.max()]\nax.plot(lims, lims, \"k--\", lw=1)\nax.set_xlabel(\"Actual sales ($k)\")\nax.set_ylabel(\"Predicted sales ($k)\")\nax.set_title(\"Predicted vs. actual (test year)\")\nplt.show()"
  },
  {
   "type": "markdown",
   "source": "## 5. 情景分析：重新分配预算\n每周把 1 万美元从电视广告转移到搜索广告，比较预测的销售额。也试试你自己的方案！"
  },
  {
   "type": "code",
   "source": "scenario = X_test.copy()\nshift = 10\nscenario[\"tv_spend_k\"] = (scenario[\"tv_spend_k\"] - shift).clip(lower=0)\nscenario[\"search_spend_k\"] = scenario[\"search_spend_k\"] + shift\nlift = model.predict(scenario).sum() - pred.sum()\nprint(f\"Predicted extra sales over the test year: ${lift:,.0f}k\")"
  },
  {
   "type": "markdown",
   "source": "## 动手练习\n1. 从特征中去掉 `price_index`。R² 和各系数如何变化？\n2. 数据中存在增长趋势，但模型中没有。加入 `week_number` 特征，看看测试误差是否下降。\n3. 用两句话向 CMO 提出预算分配建议，并指出本分析的一个局限。"
  }
 ]
};
