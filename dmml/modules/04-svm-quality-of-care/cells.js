// Generated from content/04-svm-quality-of-care/lab.py by tools/build_materials.py.
window.LAB = {
 "datasets": [
  "quality_of_care.csv"
 ],
 "cells": [
  {
   "type": "markdown",
   "source": "# Lab 4: Spotting poor-quality care with support vector machines\n**Case:** a health insurer wants to flag diabetes patients who may be receiving **poor-quality care**, so its\ncare-management nurses can intervene early. Doctors reviewed 131 patients' claims records and labeled each one\n(`PoorCare = 1` for poor care). Can a model learn to flag them from claims data alone?\n\nIn this lab you will: train **support vector machines (SVMs)**, see how the **kernel**, `C` and `gamma` change the\ndecision boundary, tune them with cross-validation, and compare with logistic regression from Module 2."
  },
  {
   "type": "code",
   "source": "import pandas as pd\nimport numpy as np\nimport matplotlib.pyplot as plt\n\nquality = pd.read_csv(\"quality_of_care.csv\")\nprint(quality.shape)\nprint(quality[\"PoorCare\"].value_counts())\nquality.head()"
  },
  {
   "type": "markdown",
   "source": "## 1. Baseline and a first look\nThe simplest model predicts the most common outcome (good care) for everyone. That baseline is the bar to beat."
  },
  {
   "type": "code",
   "source": "baseline = 1 - quality[\"PoorCare\"].mean()\nprint(f\"Baseline accuracy (predict 'good care' for everyone): {baseline:.1%}\")\n\nfig, ax = plt.subplots(figsize=(6, 5))\nfor label, color, name in [(0, \"tab:green\", \"good care\"), (1, \"tab:red\", \"poor care\")]:\n    d = quality[quality[\"PoorCare\"] == label]\n    ax.scatter(d[\"OfficeVisits\"], d[\"Narcotics\"], c=color, label=name, alpha=0.7, edgecolor=\"k\")\nax.set_xlabel(\"Office visits\")\nax.set_ylabel(\"Narcotics prescribed\")\nax.legend()\nplt.show()"
  },
  {
   "type": "markdown",
   "source": "## 2. Split and scale\nSVMs measure distances, so features must be on the same scale. `MinMaxScaler` maps each feature to 0 to 1.\nWe fit the scaler on the training data only, so no information leaks from the test set."
  },
  {
   "type": "code",
   "source": "from sklearn.model_selection import train_test_split\nfrom sklearn.preprocessing import MinMaxScaler\n\nfeatures = [\"OfficeVisits\", \"Narcotics\"]\nX_train0, X_test0, y_train, y_test = train_test_split(\n    quality[features], quality[\"PoorCare\"], test_size=0.3, stratify=quality[\"PoorCare\"], random_state=10)\nscaler = MinMaxScaler().fit(X_train0)\nX_train, X_test = scaler.transform(X_train0), scaler.transform(X_test0)\nprint(X_train.shape, X_test.shape)"
  },
  {
   "type": "markdown",
   "source": "## 3. Draw decision boundaries\nA helper function colors the regions where the model predicts good care (green) and poor care (red).\nCompare a **linear** SVM with **RBF-kernel** SVMs. `C` controls how much the model is punished for misclassified\ntraining points (big C = tighter fit); `gamma` controls how wiggly the RBF boundary can be."
  },
  {
   "type": "code",
   "source": "from sklearn.svm import SVC\n\ndef plot_boundary(model, ax, title):\n    xx, yy = np.meshgrid(np.linspace(-0.05, 1.05, 200), np.linspace(-0.05, 1.05, 200))\n    zz = model.predict(np.c_[xx.ravel(), yy.ravel()]).reshape(xx.shape)\n    ax.contourf(xx, yy, zz, levels=[-0.5, 0.5, 1.5], colors=[\"#d8f0dd\", \"#f6d5d5\"])\n    ax.scatter(X_train[:, 0], X_train[:, 1], c=np.where(y_train == 1, \"tab:red\", \"tab:green\"), edgecolor=\"k\", s=25)\n    ax.set_title(title, fontsize=10)\n    ax.set_xlabel(\"Office visits (scaled)\")\n    ax.set_ylabel(\"Narcotics (scaled)\")\n\nsettings = [(\"linear\", 10, \"scale\"), (\"rbf\", 1, 5), (\"rbf\", 100, 5), (\"rbf\", 100, 50)]\nfig, axes = plt.subplots(1, 4, figsize=(18, 4.2))\nfor ax, (kernel, C, gamma) in zip(axes, settings):\n    m = SVC(kernel=kernel, C=C, gamma=gamma).fit(X_train, y_train)\n    plot_boundary(m, ax, f\"kernel={kernel}, C={C}, gamma={gamma}\\ntrain acc={m.score(X_train, y_train):.2f}\")\nplt.tight_layout()\nplt.show()"
  },
  {
   "type": "markdown",
   "source": "Which boundary would you trust on new patients? The rightmost one fits the training data best, but is it learning\na real pattern or memorizing individual patients?\n\n## 4. Tune with cross-validation"
  },
  {
   "type": "code",
   "source": "from sklearn.model_selection import GridSearchCV, StratifiedKFold\n\nparam_grid = [\n    {\"kernel\": [\"linear\"], \"C\": [0.5, 1, 10, 100]},\n    {\"kernel\": [\"poly\"], \"C\": [0.5, 1, 10, 100], \"degree\": [2, 3]},\n    {\"kernel\": [\"rbf\"], \"C\": [0.5, 1, 10, 100], \"gamma\": [0.3, 0.5, 1, 3, 5]},\n]\nsearch = GridSearchCV(SVC(), param_grid,\n                      cv=StratifiedKFold(5, shuffle=True, random_state=1)).fit(X_train, y_train)\nprint(\"Best settings:\", search.best_params_)\nprint(f\"Cross-validated accuracy: {search.best_score_:.3f}\")\n\nfig, ax = plt.subplots(figsize=(5, 4.5))\nplot_boundary(search.best_estimator_, ax, \"Best SVM from cross-validation\")\nplt.show()"
  },
  {
   "type": "markdown",
   "source": "## 5. Test it, and compare with logistic regression"
  },
  {
   "type": "code",
   "source": "from sklearn.linear_model import LogisticRegression\nfrom sklearn.metrics import confusion_matrix, roc_auc_score\n\nlogit = LogisticRegression().fit(X_train, y_train)\nfor name, m in [(\"Best SVM\", search.best_estimator_), (\"Logistic regression\", logit)]:\n    pred = m.predict(X_test)\n    score = m.decision_function(X_test)  # a ranking score; AUC only needs the ranking\n    tn, fp, fn, tp = confusion_matrix(y_test, pred).ravel()\n    print(f\"{name:20s} accuracy={m.score(X_test, y_test):.3f}  AUC={roc_auc_score(y_test, score):.3f}\"\n          f\"  caught {tp} of {tp + fn} poor-care patients, {fp} false alarms\")\nprint(f\"Baseline accuracy on test set: {(y_test == 0).mean():.3f}\")"
  },
  {
   "type": "markdown",
   "source": "With only 131 patients, differences between models are small and noisy. For the insurer, **sensitivity**\n(catching poor-care patients) may matter more than overall accuracy.\n\n## Your turn\n1. Add `ProviderCount` and `TotalVisits` to `features`. You can't draw the boundary any more, but does test AUC improve?\n2. Set `class_weight=\"balanced\"` in `SVC`. How many more poor-care patients are caught, and at what cost in false alarms?\n3. A nurse can review 10 patients a week. How would you use the model's scores to choose them?"
  }
 ]
};
