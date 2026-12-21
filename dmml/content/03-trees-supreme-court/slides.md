# Module 3: Decision Trees and Ensembles
Applied Machine Learning in Business Analytics

## The business question
- Legal analytics firms forecast court decisions for clients
- Can we predict how Justice Stevens votes, before the hearing?
- Inputs: issue, parties, circuit, lower court's ideological direction
> Based on the well-known study comparing a tree model with legal experts' forecasts of Supreme Court decisions.

## Classification trees (CART)
- A sequence of yes/no questions on the features
- Each split makes the groups "purer" (Gini impurity)
- Leaves give a prediction and a probability
- Easy to read as business rules

## Controlling tree size
- Big trees memorize the training data (overfitting)
- min_samples_leaf, max_depth, min_impurity_decrease limit growth
- Choose the setting with cross-validation, not the test set

## Cross-validation
- Split the training data into k folds
- Train on k−1 folds, validate on the remaining one; repeat k times
- Average the k scores for each setting; pick the best

## Ensembles
- Random forest: many trees on bootstrap samples and random feature subsets; average the votes
- Boosting: trees built one after another, each fixing the previous errors
- Usually more accurate, less interpretable

## Choosing a model for a client
- Compare against a baseline (always predict the majority)
- Accuracy and AUC on the same test set
- Trade-off: accuracy vs. explainability and auditability
