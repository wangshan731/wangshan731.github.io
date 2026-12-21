# %% [markdown]
# # Lab 6: Pricing used cars with a neural network
# **Case:** a Dutch Toyota dealer buys and resells used Corollas. Pricing each trade-in by hand is slow and
# inconsistent. Using 1,436 past sales, can we predict a fair selling price from a car's age, mileage, engine and options?
#
# In this lab you will: prepare data for a **neural network** (encoding, log transform, scaling), train a
# **multi-layer perceptron**, watch its learning curve, tune it, and check whether it beats plain linear regression.

# %%
import pandas as pd
import numpy as np
import matplotlib.pyplot as plt

cars = pd.read_csv("toyota_corolla.csv")
print(cars.shape)
cars[["Model", "Price", "Age_08_04", "KM", "Fuel_Type", "HP"]].head()

# %% [markdown]
# ## 1. Choose features and prepare them
# - Keep 15 features a buyer would care about (`Age_08_04` is the car's age in months in August 2004).
# - Neural networks need numbers: `Fuel_Type` becomes dummy columns.
# - Prices are skewed, so we model **log(price)**: errors then behave like percentages.

# %%
features = ["Age_08_04", "KM", "Fuel_Type", "HP", "Automatic", "Doors", "Quarterly_Tax", "Mfr_Guarantee",
            "Guarantee_Period", "Airco", "Automatic_airco", "CD_Player", "Powered_Windows", "Sport_Model", "Tow_Bar"]
X = pd.get_dummies(cars[features], columns=["Fuel_Type"], drop_first=True, dtype=int)
y = np.log(cars["Price"])

fig, axes = plt.subplots(1, 3, figsize=(13, 3.5))
axes[0].hist(cars["Price"], bins=40); axes[0].set_title("Price (EUR)")
axes[1].hist(y, bins=40); axes[1].set_title("log(Price)")
axes[2].scatter(cars["Age_08_04"], cars["Price"], s=6, alpha=0.4); axes[2].set_title("Price vs age (months)")
plt.tight_layout()
plt.show()

# %% [markdown]
# ## 2. Split and scale
# Like SVMs, neural networks train best when every input is on a similar scale. The scaler is fit on training data only.

# %%
from sklearn.model_selection import train_test_split
from sklearn.preprocessing import MinMaxScaler

X_train0, X_test0, y_train, y_test = train_test_split(X, y, test_size=0.3, random_state=1)
scaler = MinMaxScaler().fit(X_train0)
X_train, X_test = scaler.transform(X_train0), scaler.transform(X_test0)
print(X_train.shape, X_test.shape)

# %% [markdown]
# ## 3. A benchmark: linear regression
# Always compare a complex model with a simple one. If the neural network can't beat it, use the simple one.

# %%
from sklearn.linear_model import LinearRegression
from sklearn.metrics import r2_score, mean_absolute_error

def report(name, model):
    pred_eur = np.exp(model.predict(X_test))
    true_eur = np.exp(y_test)
    print(f"{name:28s} R^2 (log price) = {r2_score(y_test, model.predict(X_test)):.3f}   "
          f"MAE = EUR {mean_absolute_error(true_eur, pred_eur):,.0f}")
    return pred_eur

lin = LinearRegression().fit(X_train, y_train)
_ = report("Linear regression", lin)

# %% [markdown]
# ## 4. Train a small neural network
# `hidden_layer_sizes=(4, 4)` means two hidden layers of 4 neurons. Each neuron takes a weighted sum of its inputs and
# applies an **activation function** (`tanh`). Training (`sgd` = stochastic gradient descent) adjusts the weights in
# small steps to reduce the error, one mini-batch of 15 cars at a time.

# %%
from sklearn.neural_network import MLPRegressor

nn_small = MLPRegressor(hidden_layer_sizes=(4, 4), activation="tanh", solver="sgd", alpha=1e-3,
                        batch_size=15, learning_rate_init=0.01, momentum=0.9, max_iter=300, random_state=1)
nn_small.fit(X_train, y_train)
_ = report("Neural net (4, 4), SGD", nn_small)

plt.plot(nn_small.loss_curve_)
plt.xlabel("Epoch (one pass through the training data)")
plt.ylabel("Training loss")
plt.title("Learning curve")
plt.show()

# %% [markdown]
# ## 5. Tune the network
# With only about 1,000 training cars, a network easily **overfits**. Two changes help here: the `lbfgs` solver, which
# works well on small datasets, and a stronger **regularization** penalty `alpha`, which keeps the weights small.

# %%
nn = MLPRegressor(hidden_layer_sizes=(16, 8), activation="tanh", solver="lbfgs", alpha=0.1,
                  max_iter=3000, random_state=1)
nn.fit(X_train, y_train)
pred_eur = report("Neural net (16, 8), tuned", nn)

true_eur = np.exp(y_test)
plt.figure(figsize=(5, 5))
plt.scatter(true_eur, pred_eur, s=8, alpha=0.5)
lims = [true_eur.min(), true_eur.max()]
plt.plot(lims, lims, "k--", lw=1)
plt.xlabel("Actual price (EUR)")
plt.ylabel("Predicted price (EUR)")
plt.title("Neural network on test cars")
plt.show()

# %% [markdown]
# ## 6. Price a trade-in
# A customer brings in a 5-year-old (60-month) petrol Corolla with 80,000 km, 110 HP, air conditioning and a CD player.

# %%
car = pd.DataFrame([dict.fromkeys(X.columns, 0)])
car[["Age_08_04", "KM", "HP", "Doors", "Quarterly_Tax", "Guarantee_Period", "Airco", "CD_Player", "Powered_Windows"]] = \
    [60, 80000, 110, 5, 85, 3, 1, 1, 1]
for name, m in [("Linear regression", lin), ("Neural network", nn)]:
    print(f"{name:18s} suggests EUR {np.exp(m.predict(scaler.transform(car)))[0]:,.0f}")

# %% [markdown]
# ## Your turn
# 1. Change `hidden_layer_sizes` to `(2,)` and to `(64, 32, 16)`. Plot test MAE against network size. Is bigger always better?
# 2. Remove the log transform (`y = cars["Price"]`) and retrain. What happens to accuracy for expensive cars?
# 3. The dealer asks: "Why did the model price this car at that number?" Which of the two models is easier to explain, and does the accuracy gain justify the neural network?
#
# *Going further (offline): rebuild this network in PyTorch or Keras. Those deep-learning libraries don't run in the
# browser, so install them locally (`pip install torch`).*
