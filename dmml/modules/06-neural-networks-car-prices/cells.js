// Generated from content/06-neural-networks-car-prices/lab.py by tools/build_materials.py.
window.LAB = {
 "datasets": [
  "toyota_corolla.csv"
 ],
 "cells": [
  {
   "type": "markdown",
   "source": "# Lab 6: Pricing used cars with a neural network\n**Case:** a Dutch Toyota dealer buys and resells used Corollas. Pricing each trade-in by hand is slow and\ninconsistent. Using 1,436 past sales, can we predict a fair selling price from a car's age, mileage, engine and options?\n\nIn this lab you will: prepare data for a **neural network** (encoding, log transform, scaling), train a\n**multi-layer perceptron**, watch its learning curve, tune it, and check whether it beats plain linear regression."
  },
  {
   "type": "code",
   "source": "import pandas as pd\nimport numpy as np\nimport matplotlib.pyplot as plt\n\ncars = pd.read_csv(\"toyota_corolla.csv\")\nprint(cars.shape)\ncars[[\"Model\", \"Price\", \"Age_08_04\", \"KM\", \"Fuel_Type\", \"HP\"]].head()"
  },
  {
   "type": "markdown",
   "source": "## 1. Choose features and prepare them\n- Keep 15 features a buyer would care about (`Age_08_04` is the car's age in months in August 2004).\n- Neural networks need numbers: `Fuel_Type` becomes dummy columns.\n- Prices are skewed, so we model **log(price)**: errors then behave like percentages."
  },
  {
   "type": "code",
   "source": "features = [\"Age_08_04\", \"KM\", \"Fuel_Type\", \"HP\", \"Automatic\", \"Doors\", \"Quarterly_Tax\", \"Mfr_Guarantee\",\n            \"Guarantee_Period\", \"Airco\", \"Automatic_airco\", \"CD_Player\", \"Powered_Windows\", \"Sport_Model\", \"Tow_Bar\"]\nX = pd.get_dummies(cars[features], columns=[\"Fuel_Type\"], drop_first=True, dtype=int)\ny = np.log(cars[\"Price\"])\n\nfig, axes = plt.subplots(1, 3, figsize=(13, 3.5))\naxes[0].hist(cars[\"Price\"], bins=40); axes[0].set_title(\"Price (EUR)\")\naxes[1].hist(y, bins=40); axes[1].set_title(\"log(Price)\")\naxes[2].scatter(cars[\"Age_08_04\"], cars[\"Price\"], s=6, alpha=0.4); axes[2].set_title(\"Price vs age (months)\")\nplt.tight_layout()\nplt.show()"
  },
  {
   "type": "markdown",
   "source": "## 2. Split and scale\nLike SVMs, neural networks train best when every input is on a similar scale. The scaler is fit on training data only."
  },
  {
   "type": "code",
   "source": "from sklearn.model_selection import train_test_split\nfrom sklearn.preprocessing import MinMaxScaler\n\nX_train0, X_test0, y_train, y_test = train_test_split(X, y, test_size=0.3, random_state=1)\nscaler = MinMaxScaler().fit(X_train0)\nX_train, X_test = scaler.transform(X_train0), scaler.transform(X_test0)\nprint(X_train.shape, X_test.shape)"
  },
  {
   "type": "markdown",
   "source": "## 3. A benchmark: linear regression\nAlways compare a complex model with a simple one. If the neural network can't beat it, use the simple one."
  },
  {
   "type": "code",
   "source": "from sklearn.linear_model import LinearRegression\nfrom sklearn.metrics import r2_score, mean_absolute_error\n\ndef report(name, model):\n    pred_eur = np.exp(model.predict(X_test))\n    true_eur = np.exp(y_test)\n    print(f\"{name:28s} R^2 (log price) = {r2_score(y_test, model.predict(X_test)):.3f}   \"\n          f\"MAE = EUR {mean_absolute_error(true_eur, pred_eur):,.0f}\")\n    return pred_eur\n\nlin = LinearRegression().fit(X_train, y_train)\n_ = report(\"Linear regression\", lin)"
  },
  {
   "type": "markdown",
   "source": "## 4. Train a small neural network\n`hidden_layer_sizes=(4, 4)` means two hidden layers of 4 neurons. Each neuron takes a weighted sum of its inputs and\napplies an **activation function** (`tanh`). Training (`sgd` = stochastic gradient descent) adjusts the weights in\nsmall steps to reduce the error, one mini-batch of 15 cars at a time."
  },
  {
   "type": "code",
   "source": "from sklearn.neural_network import MLPRegressor\n\nnn_small = MLPRegressor(hidden_layer_sizes=(4, 4), activation=\"tanh\", solver=\"sgd\", alpha=1e-3,\n                        batch_size=15, learning_rate_init=0.01, momentum=0.9, max_iter=300, random_state=1)\nnn_small.fit(X_train, y_train)\n_ = report(\"Neural net (4, 4), SGD\", nn_small)\n\nplt.plot(nn_small.loss_curve_)\nplt.xlabel(\"Epoch (one pass through the training data)\")\nplt.ylabel(\"Training loss\")\nplt.title(\"Learning curve\")\nplt.show()"
  },
  {
   "type": "markdown",
   "source": "## 5. Tune the network\nWith only about 1,000 training cars, a network easily **overfits**. Two changes help here: the `lbfgs` solver, which\nworks well on small datasets, and a stronger **regularization** penalty `alpha`, which keeps the weights small."
  },
  {
   "type": "code",
   "source": "nn = MLPRegressor(hidden_layer_sizes=(16, 8), activation=\"tanh\", solver=\"lbfgs\", alpha=0.1,\n                  max_iter=3000, random_state=1)\nnn.fit(X_train, y_train)\npred_eur = report(\"Neural net (16, 8), tuned\", nn)\n\ntrue_eur = np.exp(y_test)\nplt.figure(figsize=(5, 5))\nplt.scatter(true_eur, pred_eur, s=8, alpha=0.5)\nlims = [true_eur.min(), true_eur.max()]\nplt.plot(lims, lims, \"k--\", lw=1)\nplt.xlabel(\"Actual price (EUR)\")\nplt.ylabel(\"Predicted price (EUR)\")\nplt.title(\"Neural network on test cars\")\nplt.show()"
  },
  {
   "type": "markdown",
   "source": "## 6. Price a trade-in\nA customer brings in a 5-year-old (60-month) petrol Corolla with 80,000 km, 110 HP, air conditioning and a CD player."
  },
  {
   "type": "code",
   "source": "car = pd.DataFrame([dict.fromkeys(X.columns, 0)])\ncar[[\"Age_08_04\", \"KM\", \"HP\", \"Doors\", \"Quarterly_Tax\", \"Guarantee_Period\", \"Airco\", \"CD_Player\", \"Powered_Windows\"]] = \\\n    [60, 80000, 110, 5, 85, 3, 1, 1, 1]\nfor name, m in [(\"Linear regression\", lin), (\"Neural network\", nn)]:\n    print(f\"{name:18s} suggests EUR {np.exp(m.predict(scaler.transform(car)))[0]:,.0f}\")"
  },
  {
   "type": "markdown",
   "source": "## Your turn\n1. Change `hidden_layer_sizes` to `(2,)` and to `(64, 32, 16)`. Plot test MAE against network size. Is bigger always better?\n2. Remove the log transform (`y = cars[\"Price\"]`) and retrain. What happens to accuracy for expensive cars?\n3. The dealer asks: \"Why did the model price this car at that number?\" Which of the two models is easier to explain, and does the accuracy gain justify the neural network?\n\n*Going further (offline): rebuild this network in PyTorch or Keras. Those deep-learning libraries don't run in the\nbrowser, so install them locally (`pip install torch`).*"
  }
 ]
};
