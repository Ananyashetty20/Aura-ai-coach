"""RAG retrieval over the AURA knowledge base.

Heavy dependencies (sentence-transformers / torch / chromadb) are imported
lazily on first use. If they are unavailable on this machine, RAG degrades to
"no context" instead of taking the whole API down at import time.
"""

_state = {
    "loaded": False,
    "available": False,
    "error": None,
    "model": None,
    "collection": None,
}


def _load():
    """Import and initialise the vector store once. Never raises."""

    if _state["loaded"]:
        return _state["available"]

    _state["loaded"] = True

    try:
        from sentence_transformers import SentenceTransformer
        import chromadb

        _state["model"] = SentenceTransformer("all-MiniLM-L6-v2")

        client = chromadb.PersistentClient(path="database/chroma_db")

        _state["collection"] = client.get_or_create_collection(
            name="aura_knowledge"
        )

        _state["available"] = True

    except Exception as exc:
        _state["available"] = False
        _state["error"] = f"{type(exc).__name__}: {exc}"

        print(f"[RAG] disabled - {_state['error']}")

    return _state["available"]


def rag_status():
    """Report RAG availability for the /status endpoint."""

    available = _load()

    documents = 0

    if available:
        try:
            documents = _state["collection"].count()
        except Exception:
            documents = 0

    return {
        "available": available,
        "documents": documents,
        "error": _state["error"],
    }


def search_knowledge(query):
    """Return knowledge-base context for a query, or "" when unavailable."""

    if not _load():
        return ""

    try:
        query_embedding = _state["model"].encode(query).tolist()

        results = _state["collection"].query(
            query_embeddings=[query_embedding],
            n_results=3
        )

        documents = results.get("documents") or []

        if documents and documents[0]:
            return "\n".join(documents[0])

    except Exception as exc:
        print(f"[RAG] search failed - {type(exc).__name__}: {exc}")

    return ""
