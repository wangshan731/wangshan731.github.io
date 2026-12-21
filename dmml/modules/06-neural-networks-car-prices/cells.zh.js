// Generated from content/06-neural-networks-car-prices/lab.zh.py by tools/build_materials.py.
window.LAB = {
 "datasets": [
  "toyota_corolla.csv"
 ],
 "cells": [
  {
   "type": "markdown",
   "source": "# 实验 6：用神经网络为二手车定价\n**案例：** 荷兰的一家丰田经销商收购并转售二手卡罗拉（Corolla）。逐辆人工定价既慢又不一致。\n基于 1,436 笔历史销售记录，我们能否根据车龄、里程、发动机和配置预测合理的售价？\n\n在本实验中，你将：为**神经网络**准备数据（编码、对数变换、归一化），训练**多层感知机**，观察学习曲线，\n调整模型，并检验它是否优于普通的线性回归。"
  },
  {
   "type": "code",
   "source": "import pandas as pd\nimport numpy as np\nimport matplotlib.pyplot as plt\n\ncars = pd.read_csv(\"toyota_corolla.csv\")\nprint(cars.shape)\ncars[[\"Model\", \"Price\", \"Age_08_04\", \"KM\", \"Fuel_Type\", \"HP\"]].head()"
  },
  {
   "type": "markdown",
   "source": "## 1. 选择并准备特征\n- 保留买家关心的 15 个特征（`Age_08_04` 是截至 2004 年 8 月的车龄，单位为月）。\n- 神经网络只能处理数值：`Fuel_Type` 转换为虚拟变量。\n- 价格分布是偏态的，所以我们对 **log(价格)** 建模：这样误差的含义接近百分比。"
  },
  {
   "type": "code",
   "source": "features = [\"Age_08_04\", \"KM\", \"Fuel_Type\", \"HP\", \"Automatic\", \"Doors\", \"Quarterly_Tax\", \"Mfr_Guarantee\",\n            \"Guarantee_Period\", \"Airco\", \"Automatic_airco\", \"CD_Player\", \"Powered_Windows\", \"Sport_Model\", \"Tow_Bar\"]\nX = pd.get_dummies(cars[features], columns=[\"Fuel_Type\"], drop_first=True, dtype=int)\ny = np.log(cars[\"Price\"])\n\nfig, axes = plt.subplots(1, 3, figsize=(13, 3.5))\naxes[0].hist(cars[\"Price\"], bins=40); axes[0].set_title(\"Price (EUR)\")\naxes[1].hist(y, bins=40); axes[1].set_title(\"log(Price)\")\naxes[2].scatter(cars[\"Age_08_04\"], cars[\"Price\"], s=6, alpha=0.4); axes[2].set_title(\"Price vs age (months)\")\nplt.tight_layout()\nplt.show()"
  },
  {
   "type": "markdown",
   "source": "## 2. 划分数据并归一化\n和 SVM 一样，当所有输入处于相近尺度时，神经网络训练效果最好。归一化器只在训练数据上拟合。"
  },
  {
   "type": "code",
   "source": "from sklearn.model_selection import train_test_split\nfrom sklearn.preprocessing import MinMaxScaler\n\nX_train0, X_test0, y_train, y_test = train_test_split(X, y, test_size=0.3, random_state=1)\nscaler = MinMaxScaler().fit(X_train0)\nX_train, X_test = scaler.transform(X_train0), scaler.transform(X_test0)\nprint(X_train.shape, X_test.shape)"
  },
  {
   "type": "markdown",
   "source": "## 3. 基准模型：线性回归\n复杂模型一定要和简单模型比较。如果神经网络无法胜过简单模型，就用简单模型。"
  },
  {
   "type": "code",
   "source": "from sklearn.linear_model import LinearRegression\nfrom sklearn.metrics import r2_score, mean_absolute_error\n\ndef report(name, model):\n    pred_eur = np.exp(model.predict(X_test))\n    true_eur = np.exp(y_test)\n    print(f\"{name:28s} R^2 (log price) = {r2_score(y_test, model.predict(X_test)):.3f}   \"\n          f\"MAE = EUR {mean_absolute_error(true_eur, pred_eur):,.0f}\")\n    return pred_eur\n\nlin = LinearRegression().fit(X_train, y_train)\n_ = report(\"Linear regression\", lin)"
  },
  {
   "type": "markdown",
   "source": "## 4. 训练一个小型神经网络\n`hidden_layer_sizes=(4, 4)` 表示两个隐藏层，每层 4 个神经元。每个神经元对其输入求加权和，\n再经过**激活函数**（`tanh`）。训练（`sgd` 即随机梯度下降）每次用 15 辆车组成的小批量数据，\n以小步调整权重来减小误差。"
  },
  {
   "type": "code",
   "source": "from sklearn.neural_network import MLPRegressor\n\nnn_small = MLPRegressor(hidden_layer_sizes=(4, 4), activation=\"tanh\", solver=\"sgd\", alpha=1e-3,\n                        batch_size=15, learning_rate_init=0.01, momentum=0.9, max_iter=300, random_state=1)\nnn_small.fit(X_train, y_train)\n_ = report(\"Neural net (4, 4), SGD\", nn_small)\n\nplt.plot(nn_small.loss_curve_)\nplt.xlabel(\"Epoch (one pass through the training data)\")\nplt.ylabel(\"Training loss\")\nplt.title(\"Learning curve\")\nplt.show()"
  },
  {
   "type": "markdown",
   "source": "## 5. 调整网络\n训练数据只有约 1,000 辆车，网络很容易**过拟合**。这里有两个改进：使用在小数据集上效果好的 `lbfgs` 求解器，\n以及更强的**正则化**惩罚 `alpha`，让权重保持较小。"
  },
  {
   "type": "code",
   "source": "nn = MLPRegressor(hidden_layer_sizes=(16, 8), activation=\"tanh\", solver=\"lbfgs\", alpha=0.1,\n                  max_iter=3000, random_state=1)\nnn.fit(X_train, y_train)\npred_eur = report(\"Neural net (16, 8), tuned\", nn)\n\ntrue_eur = np.exp(y_test)\nplt.figure(figsize=(5, 5))\nplt.scatter(true_eur, pred_eur, s=8, alpha=0.5)\nlims = [true_eur.min(), true_eur.max()]\nplt.plot(lims, lims, \"k--\", lw=1)\nplt.xlabel(\"Actual price (EUR)\")\nplt.ylabel(\"Predicted price (EUR)\")\nplt.title(\"Neural network on test cars\")\nplt.show()"
  },
  {
   "type": "markdown",
   "source": "## 6. 为一辆置换车估价\n一位客户开来一辆 5 年车龄（60 个月）的汽油版卡罗拉：行驶 80,000 公里，110 马力，带空调和 CD 播放器。"
  },
  {
   "type": "code",
   "source": "car = pd.DataFrame([dict.fromkeys(X.columns, 0)])\ncar[[\"Age_08_04\", \"KM\", \"HP\", \"Doors\", \"Quarterly_Tax\", \"Guarantee_Period\", \"Airco\", \"CD_Player\", \"Powered_Windows\"]] = \\\n    [60, 80000, 110, 5, 85, 3, 1, 1, 1]\nfor name, m in [(\"Linear regression\", lin), (\"Neural network\", nn)]:\n    print(f\"{name:18s} suggests EUR {np.exp(m.predict(scaler.transform(car)))[0]:,.0f}\")"
  },
  {
   "type": "markdown",
   "source": "## 动手练习\n1. 把 `hidden_layer_sizes` 改为 `(2,)` 和 `(64, 32, 16)`。画出测试集 MAE 与网络规模的关系图。网络越大越好吗？\n2. 去掉对数变换（`y = cars[\"Price\"]`）后重新训练。对高价车的预测准确度会怎样？\n3. 经销商问：“模型为什么给这辆车定这个价？”两个模型中哪个更容易解释？准确度的提升值得使用神经网络吗？\n\n*进阶（离线）：用 PyTorch 或 Keras 重建这个网络。这些深度学习库无法在浏览器中运行，请在本地安装（`pip install torch`）。*"
  }
 ]
};
