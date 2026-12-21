# Module 6: Neural Networks
Applied Machine Learning in Business Analytics

## The business question
- A Toyota dealer prices hundreds of used Corollas a year
- Manual pricing is slow and inconsistent
- Predict a fair price from age, mileage, engine and options

## From linear regression to neural networks
- A neuron: weighted sum of inputs, then an activation function
- Hidden layers of neurons can learn non-linear patterns and interactions
- Output layer: the predicted (log) price

## Training
- Start with random weights
- Gradient descent: nudge weights to reduce the error, batch by batch
- Epoch: one pass through the training data; watch the learning curve

## Preparing the data
- Encode categories as dummy variables
- Log-transform skewed prices
- Scale inputs to 0–1 (fit the scaler on training data only)

## Tuning and overfitting
- Hyperparameters: layers, neurons, activation, learning rate, alpha (regularization)
- Small datasets overfit easily: regularize, stop early
- Always compare with a simple benchmark

## Using the model
- Back-transform predictions to euros; report MAE in euros
- Price a specific trade-in
- Explainability vs. accuracy: which model would the dealer trust?
