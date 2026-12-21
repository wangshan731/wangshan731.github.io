// Generated from content/05-clustering-movies/lab.py by tools/build_materials.py.
window.LAB = {
 "datasets": [
  "movie_catalogue.csv"
 ],
 "cells": [
  {
   "type": "markdown",
   "source": "# Lab 5: Grouping movies for recommendations with clustering\n**Case:** StreamFlix, a streaming service, adds hundreds of titles each year. New titles have no viewing history,\nso the usual \"people who watched X also watched Y\" recommendations don't work yet (the **cold-start** problem).\nThe product team asks: can we group titles by their genres, so that \"Because you watched...\" can suggest similar titles\nfrom day one?\n\nThis is **unsupervised learning**: there is no target column. In this lab you will run **hierarchical clustering**\nand **k-means**, choose the number of clusters, describe each cluster, and build a simple recommender.\n\n*Data note: the catalogue is synthetic but mirrors the structure of the MovieLens 100K movie file (19 genre flags).\nTo use the real movies offline: download `ml-100k.zip` from https://grouplens.org/datasets/movielens/100k/ (its license\nallows non-commercial research and teaching use, and forbids redistribution), unzip `u.item` next to this notebook, and\nreplace the next cell's `read_csv` line with:*\n`movies = pd.read_table(\"u.item\", sep=\"|\", header=None, encoding=\"latin-1\").drop(columns=[0, 2, 3, 4])`\n`movies.columns = [\"Title\"] + GENRES` *(with `GENRES` set to the 19 genre names listed on the Data tab).*"
  },
  {
   "type": "code",
   "source": "import pandas as pd\nimport numpy as np\nimport matplotlib.pyplot as plt\n\nmovies = pd.read_csv(\"movie_catalogue.csv\")\nprint(movies.shape)\nmovies.head()"
  },
  {
   "type": "markdown",
   "source": "## 1. Clean and prepare\nSome titles appear twice. Duplicates would count twice in the clustering, so we remove them.\nThe features are the 19 genre columns (1 = the title belongs to that genre)."
  },
  {
   "type": "code",
   "source": "print(\"Duplicate rows:\", movies.duplicated().sum())\nmovies = movies.drop_duplicates().reset_index(drop=True)\ngenres = list(movies.columns[1:])\nX = movies[genres]\nprint(movies.shape)\nX.mean().sort_values(ascending=False).round(3).head(8)"
  },
  {
   "type": "markdown",
   "source": "## 2. Hierarchical clustering\nStart with every title in its own cluster and repeatedly merge the two closest clusters. Ward's method merges the\npair that increases within-cluster variance the least. The **dendrogram** shows the merge history: long vertical\nlines mean very different groups were merged, which is a hint for where to \"cut\" the tree."
  },
  {
   "type": "code",
   "source": "import scipy.cluster.hierarchy as sch\n\nlinkage = sch.linkage(X, method=\"ward\")\nplt.figure(figsize=(14, 4.5))\nsch.dendrogram(linkage, truncate_mode=\"lastp\", p=40, no_labels=True)\nplt.title(\"Dendrogram (last 40 merges)\")\nplt.ylabel(\"Merge distance\")\nplt.show()"
  },
  {
   "type": "markdown",
   "source": "## 3. k-means and choosing k\nk-means needs the number of clusters `k` up front. The **elbow plot** shows how much tighter the clusters get as k\ngrows; past the \"elbow\", adding clusters buys little. Business judgement matters too: how many rows of\nrecommendations can the app show?"
  },
  {
   "type": "code",
   "source": "from sklearn.cluster import KMeans\n\nks = range(2, 15)\ninertia = [KMeans(n_clusters=k, n_init=10, random_state=1).fit(X).inertia_ for k in ks]\nplt.plot(list(ks), inertia, marker=\"o\")\nplt.xlabel(\"Number of clusters k\")\nplt.ylabel(\"Within-cluster sum of squares\")\nplt.title(\"Elbow plot\")\nplt.show()"
  },
  {
   "type": "code",
   "source": "k = 9\nkm = KMeans(n_clusters=k, n_init=10, random_state=1).fit(X)\nmovies[\"cluster\"] = km.labels_\nprint(movies[\"cluster\"].value_counts().sort_index().to_dict())"
  },
  {
   "type": "markdown",
   "source": "## 4. Describe the clusters\nEach cell is the share of titles in that cluster with that genre. Naming the clusters (\"family animation\",\n\"action sci-fi\"...) is what makes clustering useful to a product team."
  },
  {
   "type": "code",
   "source": "profile = movies.groupby(\"cluster\")[genres].mean()\nfig, ax = plt.subplots(figsize=(13, 4.5))\nim = ax.imshow(profile, cmap=\"Blues\", vmin=0, vmax=1, aspect=\"auto\")\nax.set_xticks(range(len(genres)))\nax.set_xticklabels(genres, rotation=60, ha=\"right\")\nax.set_yticks(range(k))\nax.set_ylabel(\"cluster\")\nfig.colorbar(im, label=\"share of titles\")\nplt.title(\"Genre profile of each k-means cluster\")\nplt.tight_layout()\nplt.show()"
  },
  {
   "type": "markdown",
   "source": "## 5. A \"Because you watched...\" recommender"
  },
  {
   "type": "code",
   "source": "def recommend(title, n=8):\n    c = movies.loc[movies[\"Title\"] == title, \"cluster\"].iloc[0]\n    same = movies[(movies[\"cluster\"] == c) & (movies[\"Title\"] != title)]\n    print(f\"Because you watched {title} (cluster {c}):\")\n    return same.sample(min(n, len(same)), random_state=0)[\"Title\"].tolist()\n\nrecommend(movies[\"Title\"].iloc[0])"
  },
  {
   "type": "markdown",
   "source": "## 6. Do the two methods agree?\nCut the hierarchical tree into the same number of clusters and cross-tabulate. Large numbers concentrated in single\ncells mean the two methods found similar groups."
  },
  {
   "type": "code",
   "source": "from sklearn.cluster import AgglomerativeClustering\n\nmovies[\"hier\"] = AgglomerativeClustering(n_clusters=k, linkage=\"ward\").fit_predict(X)\npd.crosstab(movies[\"cluster\"], movies[\"hier\"], rownames=[\"k-means\"], colnames=[\"hierarchical\"])"
  },
  {
   "type": "markdown",
   "source": "## Your turn\n1. Try k = 5 and k = 14. Which gives more useful recommendation rows for the app, and why?\n2. Change `random_state` in `KMeans`. Do the clusters change? What does that tell you about k-means?\n3. Genres alone are a weak description of a movie. Name two other features StreamFlix could add, and one risk of\n   recommending only within a cluster."
  }
 ]
};
