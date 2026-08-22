"""Build the AURA knowledge-base index.

Run from the backend directory:  python load_knowledge.py

Uses upsert with a stable id per source file, so re-running refreshes the
index instead of failing on duplicate ids.
"""

import os

KNOWLEDGE_PATH = os.path.join("..", "knowledge_base")

COLLECTION_NAME = "aura_knowledge"

CHROMA_PATH = "database/chroma_db"


def load_knowledge():

    import chromadb
    from sentence_transformers import SentenceTransformer

    model = SentenceTransformer("all-MiniLM-L6-v2")

    client = chromadb.PersistentClient(path=CHROMA_PATH)

    collection = client.get_or_create_collection(name=COLLECTION_NAME)

    if not os.path.isdir(KNOWLEDGE_PATH):
        print(f"No knowledge base found at {KNOWLEDGE_PATH}")
        return

    loaded = 0

    for root, _dirs, files in os.walk(KNOWLEDGE_PATH):

        for file in sorted(files):

            if not file.endswith(".txt"):
                continue

            path = os.path.join(root, file)

            with open(path, "r", encoding="utf-8") as handle:
                content = handle.read().strip()

            if not content:
                continue

            # Stable id so re-running updates rather than duplicates.
            doc_id = os.path.relpath(path, KNOWLEDGE_PATH).replace("\\", "/")

            collection.upsert(
                ids=[doc_id],
                documents=[content],
                embeddings=[model.encode(content).tolist()],
                metadatas=[{"source": doc_id}],
            )

            loaded += 1

            print(f"  indexed {doc_id} ({len(content)} chars)")

    print(f"\nKnowledge base loaded: {loaded} documents "
          f"({collection.count()} total in collection).")


if __name__ == "__main__":
    load_knowledge()
