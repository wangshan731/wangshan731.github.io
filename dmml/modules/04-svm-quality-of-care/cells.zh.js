// Generated from content/04-svm-quality-of-care/lab.zh.py by tools/build_materials.py.
window.LAB = {
 "datasets": [
  "quality_of_care.csv"
 ],
 "cells": [
  {
   "type": "markdown",
   "source": "# 实验 4：用支持向量机识别低质量医疗\n**案例：** 一家健康保险公司希望找出可能正在接受**低质量医疗**的糖尿病患者，以便其护理管理护士尽早干预。\n医生审阅了 131 位患者的理赔记录并逐一标注（`PoorCare = 1` 表示低质量医疗）。\n模型能否仅凭理赔数据学会识别这些患者？\n\n在本实验中，你将：训练**支持向量机（SVM）**，观察**核函数**、`C` 和 `gamma` 如何改变决策边界，\n用交叉验证调参，并与模块 2 中的逻辑回归进行比较。"
  },
  {
   "type": "code",
   "source": "import pandas as pd\nimport numpy as np\nimport matplotlib.pyplot as plt\n\nquality = pd.read_csv(\"quality_of_care.csv\")\nprint(quality.shape)\nprint(quality[\"PoorCare\"].value_counts())\nquality.head()"
  },
  {
   "type": "markdown",
   "source": "## 1. 基准模型与初步观察\n最简单的模型对所有人都预测最常见的结果（高质量医疗）。这个基准就是我们要超越的标准。"
  },
  {
   "type": "code",
   "source": "baseline = 1 - quality[\"PoorCare\"].mean()\nprint(f\"Baseline accuracy (predict 'good care' for everyone): {baseline:.1%}\")\n\nfig, ax = plt.subplots(figsize=(6, 5))\nfor label, color, name in [(0, \"tab:green\", \"good care\"), (1, \"tab:red\", \"poor care\")]:\n    d = quality[quality[\"PoorCare\"] == label]\n    ax.scatter(d[\"OfficeVisits\"], d[\"Narcotics\"], c=color, label=name, alpha=0.7, edgecolor=\"k\")\nax.set_xlabel(\"Office visits\")\nax.set_ylabel(\"Narcotics prescribed\")\nax.legend()\nplt.show()"
  },
  {
   "type": "markdown",
   "source": "## 2. 划分数据并归一化\nSVM 依赖距离计算，所以各特征必须处于相同的尺度。`MinMaxScaler` 把每个特征映射到 0 到 1。\n我们只在训练数据上拟合归一化器，避免测试集的信息泄露。"
  },
  {
   "type": "code",
   "source": "from sklearn.model_selection import train_test_split\nfrom sklearn.preprocessing import MinMaxScaler\n\nfeatures = [\"OfficeVisits\", \"Narcotics\"]\nX_train0, X_test0, y_train, y_test = train_test_split(\n    quality[features], quality[\"PoorCare\"], test_size=0.3, stratify=quality[\"PoorCare\"], random_state=10)\nscaler = MinMaxScaler().fit(X_train0)\nX_train, X_test = scaler.transform(X_train0), scaler.transform(X_test0)\nprint(X_train.shape, X_test.shape)"
  },
  {
   "type": "markdown",
   "source": "## 3. 绘制决策边界\n辅助函数会把模型预测为高质量医疗（绿色）和低质量医疗（红色）的区域着色。\n比较**线性** SVM 与 **RBF 核** SVM。`C` 控制模型对误分类训练点的惩罚程度（C 越大拟合越紧）；\n`gamma` 控制 RBF 边界的弯曲程度。"
  },
  {
   "type": "code",
   "source": "from sklearn.svm import SVC\n\ndef plot_boundary(model, ax, title):\n    xx, yy = np.meshgrid(np.linspace(-0.05, 1.05, 200), np.linspace(-0.05, 1.05, 200))\n    zz = model.predict(np.c_[xx.ravel(), yy.ravel()]).reshape(xx.shape)\n    ax.contourf(xx, yy, zz, levels=[-0.5, 0.5, 1.5], colors=[\"#d8f0dd\", \"#f6d5d5\"])\n    ax.scatter(X_train[:, 0], X_train[:, 1], c=np.where(y_train == 1, \"tab:red\", \"tab:green\"), edgecolor=\"k\", s=25)\n    ax.set_title(title, fontsize=10)\n    ax.set_xlabel(\"Office visits (scaled)\")\n    ax.set_ylabel(\"Narcotics (scaled)\")\n\nsettings = [(\"linear\", 10, \"scale\"), (\"rbf\", 1, 5), (\"rbf\", 100, 5), (\"rbf\", 100, 50)]\nfig, axes = plt.subplots(1, 4, figsize=(18, 4.2))\nfor ax, (kernel, C, gamma) in zip(axes, settings):\n    m = SVC(kernel=kernel, C=C, gamma=gamma).fit(X_train, y_train)\n    plot_boundary(m, ax, f\"kernel={kernel}, C={C}, gamma={gamma}\\ntrain acc={m.score(X_train, y_train):.2f}\")\nplt.tight_layout()\nplt.show()"
  },
  {
   "type": "markdown",
   "source": "对新患者你会信任哪条边界？最右边的边界对训练数据拟合得最好，但它学到的是真实规律，还是只是记住了个别患者？\n\n## 4. 用交叉验证调参"
  },
  {
   "type": "code",
   "source": "from sklearn.model_selection import GridSearchCV, StratifiedKFold\n\nparam_grid = [\n    {\"kernel\": [\"linear\"], \"C\": [0.5, 1, 10, 100]},\n    {\"kernel\": [\"poly\"], \"C\": [0.5, 1, 10, 100], \"degree\": [2, 3]},\n    {\"kernel\": [\"rbf\"], \"C\": [0.5, 1, 10, 100], \"gamma\": [0.3, 0.5, 1, 3, 5]},\n]\nsearch = GridSearchCV(SVC(), param_grid,\n                      cv=StratifiedKFold(5, shuffle=True, random_state=1)).fit(X_train, y_train)\nprint(\"Best settings:\", search.best_params_)\nprint(f\"Cross-validated accuracy: {search.best_score_:.3f}\")\n\nfig, ax = plt.subplots(figsize=(5, 4.5))\nplot_boundary(search.best_estimator_, ax, \"Best SVM from cross-validation\")\nplt.show()"
  },
  {
   "type": "markdown",
   "source": "## 5. 在测试集上检验，并与逻辑回归比较"
  },
  {
   "type": "code",
   "source": "from sklearn.linear_model import LogisticRegression\nfrom sklearn.metrics import confusion_matrix, roc_auc_score\n\nlogit = LogisticRegression().fit(X_train, y_train)\nfor name, m in [(\"Best SVM\", search.best_estimator_), (\"Logistic regression\", logit)]:\n    pred = m.predict(X_test)\n    score = m.decision_function(X_test)  # a ranking score; AUC only needs the ranking\n    tn, fp, fn, tp = confusion_matrix(y_test, pred).ravel()\n    print(f\"{name:20s} accuracy={m.score(X_test, y_test):.3f}  AUC={roc_auc_score(y_test, score):.3f}\"\n          f\"  caught {tp} of {tp + fn} poor-care patients, {fp} false alarms\")\nprint(f\"Baseline accuracy on test set: {(y_test == 0).mean():.3f}\")"
  },
  {
   "type": "markdown",
   "source": "只有 131 位患者时，模型之间的差异很小而且受随机性影响大。对保险公司来说，**灵敏度**（找出低质量医疗患者的比例）\n可能比整体准确率更重要。\n\n## 动手练习\n1. 把 `ProviderCount` 和 `TotalVisits` 加入 `features`。虽然无法再画出边界，但测试集 AUC 有提高吗？\n2. 在 `SVC` 中设置 `class_weight=\"balanced\"`。多找出了多少位低质量医疗患者？误报增加了多少？\n3. 一位护士每周能审查 10 位患者。你会如何利用模型的得分来挑选他们？"
  }
 ]
};
