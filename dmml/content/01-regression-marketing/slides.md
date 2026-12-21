# Module 1: Linear Regression for Marketing Decisions
Applied Machine Learning in Business Analytics

## The business question
- BrightMart spends ~$90k a week on TV, social and search ads
- CMO: "What does each extra $1k in each channel return?"
- Decision: how to split next quarter's budget
> Open with the question managers actually ask. ML is a tool for a decision, not the goal.

## What is supervised learning?
- We have inputs (X: spend, price, promos) and a known outcome (y: sales)
- The model learns a function f(X) ≈ y from past examples
- Regression = the outcome is a number; classification = the outcome is a category

## Linear regression
- sales = b0 + b1·TV + b2·Social + b3·Search + ... + error
- Fit: choose the b's that minimize the sum of squared errors
- Each coefficient = change in sales for +1 unit, holding the others fixed

## Training vs. test data
- Train on the past, test on later weeks the model has not seen
- A model that only fits the training data well is overfitting
- Time-ordered split mimics real forecasting

## Measuring fit
- R²: share of the variation in sales the model explains (1 = perfect)
- MAE: average absolute error, in business units ($k per week)
- Always plot predicted vs. actual

## From coefficients to decisions
- Compare return per $1k across channels
- Run what-if scenarios: move budget, re-predict
- Caveats: correlation ≠ causation, diminishing returns, ranges seen in data

## Lab and exercises
- Open Module 1 on the course website and run each cell
- Or download the notebook + data and work offline in Jupyter
- Deliverable: a two-sentence budget recommendation with one limitation
