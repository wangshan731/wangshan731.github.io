# Module 2: Classification for Customer Churn
Applied Machine Learning in Business Analytics

## The business question
- ConnectCo loses about a third of its customers a year
- Retention calls with a discount cost money
- Decision: which customers should we call this month?

## Classification
- Outcome is a category: churned (1) or stayed (0)
- Model outputs a probability of churn for each customer
- A threshold turns probabilities into actions (call / don't call)

## Logistic regression
- log-odds(churn) = b0 + b1·tenure + b2·contract + ...
- Probability = 1 / (1 + e^(-log-odds)), always between 0 and 1
- Positive coefficient → higher churn risk

## Preparing the data
- Categorical columns → 0/1 dummy columns
- Stratified train/test split keeps the churn rate equal
- Scaling makes coefficients comparable

## Evaluating a classifier
- Confusion matrix: true/false positives and negatives
- Precision: of those we flag, how many really churn?
- Recall: of all churners, how many do we catch?
- ROC AUC: ranking quality across all thresholds

## Choosing the threshold with money
- Each call costs $40; a saved customer is worth $300; calls work 50% of the time
- Profit = saved value from true churners called − total call cost
- The best threshold depends on the business costs, not on 0.5

## Lab and exercises
- Run Module 2 on the course website, or download the notebook
- Try a decision tree and compare AUC
- Deliverable: a call list rule and the three features to watch
