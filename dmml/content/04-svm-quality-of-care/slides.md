# Module 4: Support Vector Machines
Applied Machine Learning in Business Analytics

## The business question
- A health insurer wants to flag diabetes patients receiving poor-quality care
- Expert review is expensive: 131 patients were labeled by doctors
- Can claims data alone identify the at-risk patients?

## The idea of an SVM
- Find the boundary that separates the classes with the widest margin
- Support vectors: the training points closest to the boundary
- Only those points define the boundary

## Soft margins and C
- Real data is not perfectly separable
- C sets the penalty for points on the wrong side
- Large C: tight fit, risk of overfitting; small C: smoother, more robust

## Kernels
- Linear kernel: straight-line boundary
- Polynomial and RBF kernels: curved boundaries
- gamma (RBF): how far a single point's influence reaches; large gamma = wiggly boundary

## Practical steps
- Scale features first (SVMs use distances)
- Tune kernel, C and gamma with cross-validated grid search
- Compare with the baseline and with logistic regression

## What matters to the insurer
- Sensitivity: share of poor-care patients we catch
- False alarms cost nurse time
- Small datasets give noisy comparisons; be cautious
