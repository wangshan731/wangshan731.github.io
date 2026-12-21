# Module 5: Clustering
Applied Machine Learning in Business Analytics

## The business question
- A streaming service adds new titles with no viewing history (cold start)
- Goal: "Because you watched..." suggestions from day one
- Group titles by their genres

## Unsupervised learning
- No target variable: we look for structure in the data
- Clustering: put similar items in the same group
- Uses: customer segmentation, product grouping, recommendations

## Hierarchical clustering
- Start with each item alone; repeatedly merge the closest clusters
- Ward linkage: merge the pair that adds the least within-cluster variance
- Dendrogram shows the merge history; cut it to get clusters

## k-means
- Choose k; place k centers
- Assign each item to the nearest center; move centers to the mean; repeat
- Results depend on the random start: use several starts (n_init)

## Choosing the number of clusters
- Elbow plot of within-cluster sum of squares
- Dendrogram gaps
- Business use: how many groups can a team act on?

## From clusters to recommendations
- Describe each cluster with its genre profile and give it a name
- Recommend titles from the same cluster
- Limits: genres are coarse; risk of a "filter bubble"
