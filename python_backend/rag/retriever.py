"""
Minimal TF-IDF Retriever for Regulatory Compliance RAG
=======================================================
Uses scikit-learn's TfidfVectorizer for embedding and cosine_similarity
for retrieval. No external API calls, no vector database — everything
runs in-memory for hackathon speed.
"""
from sklearn.feature_extraction.text import TfidfVectorizer
from sklearn.metrics.pairwise import cosine_similarity

from rag.regulatory_corpus import REGULATORY_CLAUSES


# ─── Build the index at module load time ───

_corpus_texts = [clause["text"] for clause in REGULATORY_CLAUSES]
_corpus_refs = [clause["ref"] for clause in REGULATORY_CLAUSES]
_corpus_titles = [clause["title"] for clause in REGULATORY_CLAUSES]

_vectorizer = TfidfVectorizer(
    stop_words="english",
    max_features=5000,
    ngram_range=(1, 2),
)
_tfidf_matrix = _vectorizer.fit_transform(_corpus_texts)

print(f"[RAG] TF-IDF index built — {len(REGULATORY_CLAUSES)} clauses indexed")


def retrieve(query: str, top_k: int = 2) -> list[dict]:
    """
    Retrieve the top-k most relevant regulatory clauses for a query.

    Returns a list of dicts:
        [{"ref": "OISD-105 §4.2.3", "title": "...", "text": "...", "score": 0.85}, ...]
    """
    query_vec = _vectorizer.transform([query])
    scores = cosine_similarity(query_vec, _tfidf_matrix).flatten()

    # Get top-k indices sorted by descending score
    top_indices = scores.argsort()[::-1][:top_k]

    results = []
    for idx in top_indices:
        if scores[idx] > 0.01:  # minimum relevance threshold
            results.append({
                "ref": _corpus_refs[idx],
                "title": _corpus_titles[idx],
                "text": _corpus_texts[idx],
                "score": round(float(scores[idx]), 3),
            })

    return results
