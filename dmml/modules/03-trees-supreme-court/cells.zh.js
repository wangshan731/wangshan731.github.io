// Generated from content/03-trees-supreme-court/lab.zh.py by tools/build_materials.py.
window.LAB = {
 "datasets": [
  "stevens.csv"
 ],
 "cells": [
  {
   "type": "markdown",
   "source": "# 实验 3：决策树能预测最高法院的投票吗？\n**案例：** 一家诉讼分析公司希望预测美国最高法院大法官约翰·保罗·史蒂文斯（John Paul Stevens）在案件中的投票，\n只使用开庭前就已知的信息：案件议题、当事人、下级法院及其裁决的意识形态倾向。\n`Reverse = 1` 表示史蒂文斯投票**推翻**下级法院的裁决。\n\n在本实验中，你将：构建**分类树（CART）**，像阅读业务规则一样解读它，用**交叉验证**调参，\n并与**随机森林**和**提升（Boosting）**方法进行比较。"
  },
  {
   "type": "code",
   "source": "import pandas as pd\nimport numpy as np\nimport matplotlib.pyplot as plt\n\nstevens = pd.read_csv(\"stevens.csv\")\nprint(stevens.shape)\nprint(f\"Share of cases Stevens voted to reverse: {stevens['Reverse'].mean():.1%}\")\nstevens.head()"
  },
  {
   "type": "markdown",
   "source": "## 1. 探索案件数据\n下级法院裁决的意识形态倾向重要吗？"
  },
  {
   "type": "code",
   "source": "fig, axes = plt.subplots(1, 2, figsize=(12, 4))\nstevens.groupby(\"LowerCourt\")[\"Reverse\"].mean().plot.bar(ax=axes[0], rot=0, title=\"Reverse rate by lower-court direction\")\nstevens.groupby(\"Issue\")[\"Reverse\"].mean().sort_values().plot.barh(ax=axes[1], title=\"Reverse rate by issue\")\nplt.tight_layout()\nplt.show()"
  },
  {
   "type": "markdown",
   "source": "## 2. 准备数据\nscikit-learn 只能处理数值，因此每个类别都转换为 0/1 虚拟变量。`Docket` 只是案件编号，所以删掉它。\n我们留出 30% 的案件作为测试集。"
  },
  {
   "type": "code",
   "source": "from sklearn.model_selection import train_test_split\n\nX = pd.get_dummies(stevens.drop(columns=[\"Docket\", \"Reverse\"]), columns=[\"Term\", \"Circuit\", \"Issue\", \"Petitioner\", \"Respondent\", \"LowerCourt\"], dtype=int)\ny = stevens[\"Reverse\"]\nX_train, X_test, y_train, y_test = train_test_split(X, y, test_size=0.3, stratify=y, random_state=3000)\nprint(X_train.shape, X_test.shape)\nprint(f\"Baseline (always predict 'reverse') test accuracy: {(y_test == 1).mean():.3f}\")"
  },
  {
   "type": "markdown",
   "source": "## 3. 构建分类树\n决策树通过一连串“是/否”问题进行预测。`min_samples_leaf=5` 防止树生成只记住个别案件的极小叶结点。\n每个方框显示该结点的问题、到达该结点的训练案件数以及各类别的分布。"
  },
  {
   "type": "code",
   "source": "from sklearn.tree import DecisionTreeClassifier, plot_tree\nfrom sklearn.metrics import accuracy_score, roc_auc_score\n\ncart = DecisionTreeClassifier(min_samples_leaf=5, random_state=100).fit(X_train, y_train)\nprint(f\"Leaves: {cart.get_n_leaves()}  depth: {cart.get_depth()}\")\nprint(f\"Test accuracy: {accuracy_score(y_test, cart.predict(X_test)):.3f}\")\nprint(f\"Test AUC:      {roc_auc_score(y_test, cart.predict_proba(X_test)[:, 1]):.3f}\")\n\nplt.figure(figsize=(16, 7))\nplot_tree(cart, max_depth=3, feature_names=list(X.columns), class_names=[\"affirm\", \"reverse\"], filled=True, fontsize=8)\nplt.title(\"Top 3 levels of the tree\")\nplt.show()"
  },
  {
   "type": "markdown",
   "source": "## 4. 用交叉验证调优决策树\n大树能很好地拟合训练案件，但未必能推广到新案件。`min_impurity_decrease` 是一种惩罚：只有当分裂使纯度提高\n至少这么多时才进行分裂。我们在训练集上用 5 折**交叉验证**来选择它。"
  },
  {
   "type": "code",
   "source": "from sklearn.model_selection import GridSearchCV, StratifiedKFold\n\ngrid = GridSearchCV(\n    DecisionTreeClassifier(min_samples_leaf=5, random_state=100),\n    param_grid={\"min_impurity_decrease\": np.arange(0, 0.05, 0.0025)},\n    scoring=\"accuracy\",\n    cv=StratifiedKFold(n_splits=5, shuffle=True, random_state=33),\n).fit(X_train, y_train)\n\nres = pd.DataFrame(grid.cv_results_)\nplt.plot(res[\"param_min_impurity_decrease\"].astype(float), res[\"mean_test_score\"], marker=\"o\")\nplt.xlabel(\"min_impurity_decrease (bigger = simpler tree)\")\nplt.ylabel(\"Cross-validated accuracy\")\nplt.show()\n\nbest_tree = grid.best_estimator_\nprint(f\"Best min_impurity_decrease: {grid.best_params_['min_impurity_decrease']:.4f}   leaves: {best_tree.get_n_leaves()}\")\nprint(f\"Test accuracy of tuned tree: {best_tree.score(X_test, y_test):.3f}\")"
  },
  {
   "type": "code",
   "source": "plt.figure(figsize=(10, 5))\nplot_tree(best_tree, feature_names=list(X.columns), class_names=[\"affirm\", \"reverse\"], filled=True, fontsize=9)\nplt.title(\"Tuned tree\")\nplt.show()"
  },
  {
   "type": "markdown",
   "source": "调优后的树简单得多，在新案件上往往也更准确。你能用一句话把它表述成一条规则吗？\n\n## 5. 随机森林：多棵树投票\n随机森林会生成数百棵树，每棵树使用案件的一个自助（bootstrap）样本和随机选取的部分特征，最后汇总它们的投票。\n它的预测通常更好，但更难解释。"
  },
  {
   "type": "code",
   "source": "from sklearn.ensemble import RandomForestClassifier\n\nforest = RandomForestClassifier(n_estimators=200, min_samples_leaf=5, random_state=100).fit(X_train, y_train)\nprint(f\"Random forest test accuracy: {forest.score(X_test, y_test):.3f}\")\n\nimportance = pd.Series(forest.feature_importances_, index=X.columns).sort_values().tail(10)\nimportance.plot.barh(figsize=(6, 4), title=\"Top 10 features in the forest\")\nplt.tight_layout()\nplt.show()"
  },
  {
   "type": "markdown",
   "source": "## 6. 提升方法与模型比较\n**提升（Boosting）**依次构建多棵树，每棵新树都重点关注前面的树预测错的案件。"
  },
  {
   "type": "code",
   "source": "from sklearn.ensemble import AdaBoostClassifier, GradientBoostingClassifier\n\nmodels = {\n    \"Baseline (always reverse)\": None,\n    \"CART (min_samples_leaf=5)\": cart,\n    \"CART tuned by CV\": best_tree,\n    \"Random forest\": forest,\n    \"AdaBoost\": AdaBoostClassifier(n_estimators=100, learning_rate=0.1, random_state=100).fit(X_train, y_train),\n    \"Gradient boosting\": GradientBoostingClassifier(n_estimators=100, learning_rate=0.05, max_depth=2, random_state=100).fit(X_train, y_train),\n}\nrows = []\nfor name, m in models.items():\n    if m is None:\n        rows.append({\"model\": name, \"accuracy\": (y_test == 1).mean(), \"AUC\": 0.5})\n    else:\n        rows.append({\"model\": name, \"accuracy\": m.score(X_test, y_test), \"AUC\": roc_auc_score(y_test, m.predict_proba(X_test)[:, 1])})\npd.DataFrame(rows).set_index(\"model\").round(3)"
  },
  {
   "type": "markdown",
   "source": "## 动手练习\n1. 把网格搜索中的 `min_impurity_decrease` 换成 1 到 10 的 `max_depth`。哪个深度最好？得到的树一样吗？\n2. 把 `train_test_split` 中的 `random_state` 改为 1、2、3。各模型的准确率稳定吗？这说明只有 170 个案件的测试集有什么问题？\n3. 客户要求一个可以审计的模型。你会给他们哪个模型？为什么？"
  }
 ]
};
