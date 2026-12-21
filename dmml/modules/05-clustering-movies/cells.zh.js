// Generated from content/05-clustering-movies/lab.zh.py by tools/build_materials.py.
window.LAB = {
 "datasets": [
  "movie_catalogue.csv"
 ],
 "cells": [
  {
   "type": "markdown",
   "source": "# 实验 5：用聚类为电影推荐分组\n**案例：** 流媒体平台 StreamFlix 每年新增数百部影片。新影片还没有观看记录，\n所以常见的“看过 X 的人也看过 Y”推荐还用不上（即**冷启动**问题）。\n产品团队提出：能否按类型对影片分组，让“因为你看过……”从上线第一天起就能推荐相似影片？\n\n这是**无监督学习**：数据中没有目标列。在本实验中，你将进行**层次聚类**和 **k-means 聚类**，选择簇的数量，\n描述每个簇，并构建一个简单的推荐器。\n\n*数据说明：本片库为模拟数据，但结构与 MovieLens 100K 的电影文件相同（19 个类型标记）。\n如需离线使用真实电影数据：从 https://grouplens.org/datasets/movielens/100k/ 下载 `ml-100k.zip`\n（其许可允许非商业的研究和教学使用，但禁止再分发），把 `u.item` 解压到本笔记本所在文件夹，\n然后把下一个单元中的 `read_csv` 一行替换为：*\n`movies = pd.read_table(\"u.item\", sep=\"|\", header=None, encoding=\"latin-1\").drop(columns=[0, 2, 3, 4])`\n`movies.columns = [\"Title\"] + GENRES` *（其中 `GENRES` 为“数据”部分列出的 19 个类型名称）。*"
  },
  {
   "type": "code",
   "source": "import pandas as pd\nimport numpy as np\nimport matplotlib.pyplot as plt\n\nmovies = pd.read_csv(\"movie_catalogue.csv\")\nprint(movies.shape)\nmovies.head()"
  },
  {
   "type": "markdown",
   "source": "## 1. 清洗与准备\n有些影片出现了两次。重复记录会在聚类中被计算两次，所以要删除。\n特征是 19 个类型列（1 表示该影片属于这一类型）。"
  },
  {
   "type": "code",
   "source": "print(\"Duplicate rows:\", movies.duplicated().sum())\nmovies = movies.drop_duplicates().reset_index(drop=True)\ngenres = list(movies.columns[1:])\nX = movies[genres]\nprint(movies.shape)\nX.mean().sort_values(ascending=False).round(3).head(8)"
  },
  {
   "type": "markdown",
   "source": "## 2. 层次聚类\n一开始每部影片自成一簇，然后不断合并距离最近的两个簇。Ward 方法每次合并使簇内方差增加最少的一对簇。\n**树状图**展示合并过程：很长的竖线表示合并了差异很大的两组，这提示我们应该在哪里“切”树。"
  },
  {
   "type": "code",
   "source": "import scipy.cluster.hierarchy as sch\n\nlinkage = sch.linkage(X, method=\"ward\")\nplt.figure(figsize=(14, 4.5))\nsch.dendrogram(linkage, truncate_mode=\"lastp\", p=40, no_labels=True)\nplt.title(\"Dendrogram (last 40 merges)\")\nplt.ylabel(\"Merge distance\")\nplt.show()"
  },
  {
   "type": "markdown",
   "source": "## 3. k-means 与 k 的选择\nk-means 需要事先指定簇的数量 `k`。**肘部图**显示随着 k 增大簇变得多紧凑；过了“肘部”之后，\n再增加簇的收益就很小了。业务判断同样重要：应用里能展示多少行推荐？"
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
   "source": "## 4. 描述各个簇\n每个格子表示该簇中具有该类型的影片所占比例。给簇命名（如“家庭动画”“动作科幻”……）\n才能让聚类结果对产品团队真正有用。"
  },
  {
   "type": "code",
   "source": "profile = movies.groupby(\"cluster\")[genres].mean()\nfig, ax = plt.subplots(figsize=(13, 4.5))\nim = ax.imshow(profile, cmap=\"Blues\", vmin=0, vmax=1, aspect=\"auto\")\nax.set_xticks(range(len(genres)))\nax.set_xticklabels(genres, rotation=60, ha=\"right\")\nax.set_yticks(range(k))\nax.set_ylabel(\"cluster\")\nfig.colorbar(im, label=\"share of titles\")\nplt.title(\"Genre profile of each k-means cluster\")\nplt.tight_layout()\nplt.show()"
  },
  {
   "type": "markdown",
   "source": "## 5. “因为你看过……”推荐器"
  },
  {
   "type": "code",
   "source": "def recommend(title, n=8):\n    c = movies.loc[movies[\"Title\"] == title, \"cluster\"].iloc[0]\n    same = movies[(movies[\"cluster\"] == c) & (movies[\"Title\"] != title)]\n    print(f\"Because you watched {title} (cluster {c}):\")\n    return same.sample(min(n, len(same)), random_state=0)[\"Title\"].tolist()\n\nrecommend(movies[\"Title\"].iloc[0])"
  },
  {
   "type": "markdown",
   "source": "## 6. 两种方法的结果一致吗？\n把层次聚类树切成相同数量的簇并做交叉表。如果大的数字集中在个别格子里，说明两种方法找到了相似的分组。"
  },
  {
   "type": "code",
   "source": "from sklearn.cluster import AgglomerativeClustering\n\nmovies[\"hier\"] = AgglomerativeClustering(n_clusters=k, linkage=\"ward\").fit_predict(X)\npd.crosstab(movies[\"cluster\"], movies[\"hier\"], rownames=[\"k-means\"], colnames=[\"hierarchical\"])"
  },
  {
   "type": "markdown",
   "source": "## 动手练习\n1. 试试 k = 5 和 k = 14。哪一个能为应用提供更有用的推荐行？为什么？\n2. 改变 `KMeans` 中的 `random_state`。簇会变化吗？这说明了 k-means 的什么特点？\n3. 仅凭类型描述一部电影是不够的。请提出 StreamFlix 还可以加入的两个特征，并说明只在簇内推荐的一个风险。"
  }
 ]
};
