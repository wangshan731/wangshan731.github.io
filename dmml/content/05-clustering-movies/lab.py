# %% [markdown]
# # Lab 5: Grouping movies for recommendations with clustering
# **Case:** StreamFlix, a streaming service, adds hundreds of titles each year. New titles have no viewing history,
# so the usual "people who watched X also watched Y" recommendations don't work yet (the **cold-start** problem).
# The product team asks: can we group titles by their genres, so that "Because you watched..." can suggest similar titles
# from day one?
#
# This is **unsupervised learning**: there is no target column. In this lab you will run **hierarchical clustering**
# and **k-means**, choose the number of clusters, describe each cluster, and build a simple recommender.
#
# *Data note: the catalogue is synthetic but mirrors the structure of the MovieLens 100K movie file (19 genre flags).
# To use the real movies offline: download `ml-100k.zip` from https://grouplens.org/datasets/movielens/100k/ (its license
# allows non-commercial research and teaching use, and forbids redistribution), unzip `u.item` next to this notebook, and
# replace the next cell's `read_csv` line with:*
# `movies = pd.read_table("u.item", sep="|", header=None, encoding="latin-1").drop(columns=[0, 2, 3, 4])`
# `movies.columns = ["Title"] + GENRES` *(with `GENRES` set to the 19 genre names listed on the Data tab).*

# %%
import pandas as pd
import numpy as np
import matplotlib.pyplot as plt

movies = pd.read_csv("movie_catalogue.csv")
print(movies.shape)
movies.head()

# %% [markdown]
# ## 1. Clean and prepare
# Some titles appear twice. Duplicates would count twice in the clustering, so we remove them.
# The features are the 19 genre columns (1 = the title belongs to that genre).

# %%
print("Duplicate rows:", movies.duplicated().sum())
movies = movies.drop_duplicates().reset_index(drop=True)
genres = list(movies.columns[1:])
X = movies[genres]
print(movies.shape)
X.mean().sort_values(ascending=False).round(3).head(8)

# %% [markdown]
# ## 2. Hierarchical clustering
# Start with every title in its own cluster and repeatedly merge the two closest clusters. Ward's method merges the
# pair that increases within-cluster variance the least. The **dendrogram** shows the merge history: long vertical
# lines mean very different groups were merged, which is a hint for where to "cut" the tree.

# %%
import scipy.cluster.hierarchy as sch

linkage = sch.linkage(X, method="ward")
plt.figure(figsize=(14, 4.5))
sch.dendrogram(linkage, truncate_mode="lastp", p=40, no_labels=True)
plt.title("Dendrogram (last 40 merges)")
plt.ylabel("Merge distance")
plt.show()

# %% [markdown]
# ## 3. k-means and choosing k
# k-means needs the number of clusters `k` up front. The **elbow plot** shows how much tighter the clusters get as k
# grows; past the "elbow", adding clusters buys little. Business judgement matters too: how many rows of
# recommendations can the app show?

# %%
from sklearn.cluster import KMeans

ks = range(2, 15)
inertia = [KMeans(n_clusters=k, n_init=10, random_state=1).fit(X).inertia_ for k in ks]
plt.plot(list(ks), inertia, marker="o")
plt.xlabel("Number of clusters k")
plt.ylabel("Within-cluster sum of squares")
plt.title("Elbow plot")
plt.show()

# %%
k = 9
km = KMeans(n_clusters=k, n_init=10, random_state=1).fit(X)
movies["cluster"] = km.labels_
print(movies["cluster"].value_counts().sort_index().to_dict())

# %% [markdown]
# ## 4. Describe the clusters
# Each cell is the share of titles in that cluster with that genre. Naming the clusters ("family animation",
# "action sci-fi"...) is what makes clustering useful to a product team.

# %%
profile = movies.groupby("cluster")[genres].mean()
fig, ax = plt.subplots(figsize=(13, 4.5))
im = ax.imshow(profile, cmap="Blues", vmin=0, vmax=1, aspect="auto")
ax.set_xticks(range(len(genres)))
ax.set_xticklabels(genres, rotation=60, ha="right")
ax.set_yticks(range(k))
ax.set_ylabel("cluster")
fig.colorbar(im, label="share of titles")
plt.title("Genre profile of each k-means cluster")
plt.tight_layout()
plt.show()

# %% [markdown]
# ## 5. A "Because you watched..." recommender

# %%
def recommend(title, n=8):
    c = movies.loc[movies["Title"] == title, "cluster"].iloc[0]
    same = movies[(movies["cluster"] == c) & (movies["Title"] != title)]
    print(f"Because you watched {title} (cluster {c}):")
    return same.sample(min(n, len(same)), random_state=0)["Title"].tolist()

recommend(movies["Title"].iloc[0])

# %% [markdown]
# ## 6. Do the two methods agree?
# Cut the hierarchical tree into the same number of clusters and cross-tabulate. Large numbers concentrated in single
# cells mean the two methods found similar groups.

# %%
from sklearn.cluster import AgglomerativeClustering

movies["hier"] = AgglomerativeClustering(n_clusters=k, linkage="ward").fit_predict(X)
pd.crosstab(movies["cluster"], movies["hier"], rownames=["k-means"], colnames=["hierarchical"])

# %% [markdown]
# ## Your turn
# 1. Try k = 5 and k = 14. Which gives more useful recommendation rows for the app, and why?
# 2. Change `random_state` in `KMeans`. Do the clusters change? What does that tell you about k-means?
# 3. Genres alone are a weak description of a movie. Name two other features StreamFlix could add, and one risk of
#    recommending only within a cluster.
