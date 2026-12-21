// Generated from content/03-trees-supreme-court/lab.py by tools/build_materials.py.
window.LAB = {
 "datasets": [
  "stevens.csv"
 ],
 "cells": [
  {
   "type": "markdown",
   "source": "# Lab 3: Can a tree predict a Supreme Court vote?\n**Case:** a litigation-analytics firm wants to forecast how U.S. Supreme Court Justice John Paul Stevens will vote\non a case, using only facts known before the hearing: the issue, the parties, the lower court and its ideological\ndirection. `Reverse = 1` means Stevens voted to **reverse** the lower court's decision.\n\nIn this lab you will: build a **classification tree (CART)**, read it like a set of business rules, tune it with\n**cross-validation**, and compare it with **random forests** and **boosting**."
  },
  {
   "type": "code",
   "source": "import pandas as pd\nimport numpy as np\nimport matplotlib.pyplot as plt\n\nstevens = pd.read_csv(\"stevens.csv\")\nprint(stevens.shape)\nprint(f\"Share of cases Stevens voted to reverse: {stevens['Reverse'].mean():.1%}\")\nstevens.head()"
  },
  {
   "type": "markdown",
   "source": "## 1. Explore the cases\nDoes the ideological direction of the lower court's decision matter?"
  },
  {
   "type": "code",
   "source": "fig, axes = plt.subplots(1, 2, figsize=(12, 4))\nstevens.groupby(\"LowerCourt\")[\"Reverse\"].mean().plot.bar(ax=axes[0], rot=0, title=\"Reverse rate by lower-court direction\")\nstevens.groupby(\"Issue\")[\"Reverse\"].mean().sort_values().plot.barh(ax=axes[1], title=\"Reverse rate by issue\")\nplt.tight_layout()\nplt.show()"
  },
  {
   "type": "markdown",
   "source": "## 2. Prepare the data\nscikit-learn needs numbers, so each category becomes a 0/1 dummy column. `Docket` is just a case ID, so we drop it.\nWe keep 30% of cases aside as a test set."
  },
  {
   "type": "code",
   "source": "from sklearn.model_selection import train_test_split\n\nX = pd.get_dummies(stevens.drop(columns=[\"Docket\", \"Reverse\"]), columns=[\"Term\", \"Circuit\", \"Issue\", \"Petitioner\", \"Respondent\", \"LowerCourt\"], dtype=int)\ny = stevens[\"Reverse\"]\nX_train, X_test, y_train, y_test = train_test_split(X, y, test_size=0.3, stratify=y, random_state=3000)\nprint(X_train.shape, X_test.shape)\nprint(f\"Baseline (always predict 'reverse') test accuracy: {(y_test == 1).mean():.3f}\")"
  },
  {
   "type": "markdown",
   "source": "## 3. Grow a classification tree\nA tree asks a sequence of yes/no questions. `min_samples_leaf=5` stops it from creating tiny leaves that memorize\nindividual cases. Each box shows the question, how many training cases reach it, and the class split."
  },
  {
   "type": "code",
   "source": "from sklearn.tree import DecisionTreeClassifier, plot_tree\nfrom sklearn.metrics import accuracy_score, roc_auc_score\n\ncart = DecisionTreeClassifier(min_samples_leaf=5, random_state=100).fit(X_train, y_train)\nprint(f\"Leaves: {cart.get_n_leaves()}  depth: {cart.get_depth()}\")\nprint(f\"Test accuracy: {accuracy_score(y_test, cart.predict(X_test)):.3f}\")\nprint(f\"Test AUC:      {roc_auc_score(y_test, cart.predict_proba(X_test)[:, 1]):.3f}\")\n\nplt.figure(figsize=(16, 7))\nplot_tree(cart, max_depth=3, feature_names=list(X.columns), class_names=[\"affirm\", \"reverse\"], filled=True, fontsize=8)\nplt.title(\"Top 3 levels of the tree\")\nplt.show()"
  },
  {
   "type": "markdown",
   "source": "## 4. Tune the tree with cross-validation\nA big tree fits the training cases well but may not generalize. `min_impurity_decrease` is a penalty: a split is\nonly made if it improves purity by at least that much. We let 5-fold **cross-validation** on the training set pick it."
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
   "source": "The tuned tree is much simpler, and often more accurate on new cases. Can you state it as a one-sentence rule?\n\n## 5. Random forest: many trees vote\nA random forest grows hundreds of trees, each on a bootstrap sample of cases and a random subset of features,\nand averages their votes. It usually predicts better but is harder to explain."
  },
  {
   "type": "code",
   "source": "from sklearn.ensemble import RandomForestClassifier\n\nforest = RandomForestClassifier(n_estimators=200, min_samples_leaf=5, random_state=100).fit(X_train, y_train)\nprint(f\"Random forest test accuracy: {forest.score(X_test, y_test):.3f}\")\n\nimportance = pd.Series(forest.feature_importances_, index=X.columns).sort_values().tail(10)\nimportance.plot.barh(figsize=(6, 4), title=\"Top 10 features in the forest\")\nplt.tight_layout()\nplt.show()"
  },
  {
   "type": "markdown",
   "source": "## 6. Boosting and a model comparison\n**Boosting** builds trees one after another, each one focusing on the cases the previous trees got wrong."
  },
  {
   "type": "code",
   "source": "from sklearn.ensemble import AdaBoostClassifier, GradientBoostingClassifier\n\nmodels = {\n    \"Baseline (always reverse)\": None,\n    \"CART (min_samples_leaf=5)\": cart,\n    \"CART tuned by CV\": best_tree,\n    \"Random forest\": forest,\n    \"AdaBoost\": AdaBoostClassifier(n_estimators=100, learning_rate=0.1, random_state=100).fit(X_train, y_train),\n    \"Gradient boosting\": GradientBoostingClassifier(n_estimators=100, learning_rate=0.05, max_depth=2, random_state=100).fit(X_train, y_train),\n}\nrows = []\nfor name, m in models.items():\n    if m is None:\n        rows.append({\"model\": name, \"accuracy\": (y_test == 1).mean(), \"AUC\": 0.5})\n    else:\n        rows.append({\"model\": name, \"accuracy\": m.score(X_test, y_test), \"AUC\": roc_auc_score(y_test, m.predict_proba(X_test)[:, 1])})\npd.DataFrame(rows).set_index(\"model\").round(3)"
  },
  {
   "type": "markdown",
   "source": "## Your turn\n1. Replace `min_impurity_decrease` in the grid with `max_depth` from 1 to 10. Which depth wins, and is the tree the same?\n2. Change `random_state` in `train_test_split` to 1, 2 and 3. How stable is each model's accuracy? What does that say about a 170-case test set?\n3. A client asks for a model they can audit. Which model would you give them and why?"
  }
 ]
};
