"""
Pluggable product storage layer for FoodDecoder.

Why this exists:
Hugging Face Spaces free tier uses an ephemeral disk — any local SQLite file is
wiped whenever the Space sleeps, restarts, or rebuilds.

Supported backends behind `ProductRepository`:
1. `TursoProductRepository` (Recommended for Hugging Face Spaces production):
   Uses Turso's free hosted libSQL/SQLite over HTTP (`httpx`), requiring zero
   extra native drivers and keeping sub-50ms edge reads. Activated automatically
   when `TURSO_DATABASE_URL` and `TURSO_AUTH_TOKEN` are set.
2. `SQLiteProductRepository` (Default for local dev):
   Uses Python's built-in `sqlite3` module (`SQLITE_DB_PATH`).
"""

from __future__ import annotations

import json
import os
import sqlite3
import threading
from abc import ABC, abstractmethod
from dataclasses import dataclass
from datetime import datetime, timezone
from pathlib import Path
from typing import Any, Dict, Literal, Optional

import httpx

ProductSource = Literal["openfoodfacts", "user"]

SCHEMA_SQL = """
CREATE TABLE IF NOT EXISTS products (
    barcode TEXT PRIMARY KEY,
    name TEXT NOT NULL,
    brand TEXT NOT NULL DEFAULT '',
    ingredients_text TEXT NOT NULL,
    nutrition_json TEXT,
    allergens TEXT NOT NULL DEFAULT '',
    source TEXT NOT NULL CHECK (source IN ('openfoodfacts', 'user')),
    verified INTEGER NOT NULL DEFAULT 0,
    created_at TEXT NOT NULL,
    updated_at TEXT NOT NULL
);
"""


def utc_now_iso() -> str:
    return datetime.now(timezone.utc).replace(microsecond=0).isoformat()


@dataclass
class ProductRecord:
    barcode: str
    name: str
    brand: str
    ingredients_text: str
    nutrition: Optional[Dict[str, Any]]
    allergens: str
    source: ProductSource
    verified: bool
    created_at: str
    updated_at: str

    def to_dict(self) -> Dict[str, Any]:
        return {
            "barcode": self.barcode,
            "name": self.name,
            "brand": self.brand,
            "ingredients_text": self.ingredients_text,
            "nutrition": self.nutrition,
            "allergens": self.allergens,
            "source": self.source,
            "verified": self.verified,
            "community_unverified": (self.source == "user" and not self.verified),
            "created_at": self.created_at,
            "updated_at": self.updated_at,
        }


def _row_to_record(row: Dict[str, Any]) -> ProductRecord:
    raw_nutrition = row.get("nutrition_json")
    nutrition: Optional[Dict[str, Any]] = None
    if raw_nutrition:
        try:
            parsed = json.loads(raw_nutrition)
            if isinstance(parsed, dict):
                nutrition = parsed
        except (TypeError, ValueError):
            nutrition = None

    source_val = row.get("source", "user")
    source: ProductSource = "openfoodfacts" if source_val == "openfoodfacts" else "user"

    return ProductRecord(
        barcode=str(row["barcode"]),
        name=str(row.get("name") or ""),
        brand=str(row.get("brand") or ""),
        ingredients_text=str(row.get("ingredients_text") or ""),
        nutrition=nutrition,
        allergens=str(row.get("allergens") or ""),
        source=source,
        verified=bool(int(row.get("verified") or 0)),
        created_at=str(row.get("created_at") or ""),
        updated_at=str(row.get("updated_at") or ""),
    )


class ProductRepository(ABC):
    """Small storage interface so the underlying DB can be swapped cleanly."""

    backend_name: str = "abstract"

    @abstractmethod
    async def init(self) -> None:
        """Ensure schema/tables exist."""

    @abstractmethod
    async def get_by_barcode(self, barcode: str) -> Optional[ProductRecord]:
        """Look up a single product by normalized barcode."""

    @abstractmethod
    async def upsert(
        self,
        *,
        barcode: str,
        name: str,
        brand: str,
        ingredients_text: str,
        nutrition: Optional[Dict[str, Any]] = None,
        allergens: str = "",
        source: ProductSource = "user",
        verified: bool = False,
    ) -> ProductRecord:
        """Insert or update a product record, preserving verified records against unverified overwrites."""


class SQLiteProductRepository(ProductRepository):
    """Local SQLite implementation for zero-config local development."""

    backend_name = "sqlite"

    def __init__(self, db_path: str) -> None:
        self.db_path = Path(db_path)
        self._lock = threading.Lock()

    def _connect(self) -> sqlite3.Connection:
        self.db_path.parent.mkdir(parents=True, exist_ok=True)
        conn = sqlite3.connect(str(self.db_path), timeout=10.0)
        conn.row_factory = sqlite3.Row
        return conn

    async def init(self) -> None:
        with self._lock, self._connect() as conn:
            conn.execute("PRAGMA journal_mode=WAL;")
            conn.executescript(SCHEMA_SQL)
            conn.commit()

    async def get_by_barcode(self, barcode: str) -> Optional[ProductRecord]:
        with self._lock, self._connect() as conn:
            cur = conn.execute(
                "SELECT barcode, name, brand, ingredients_text, nutrition_json, "
                "allergens, source, verified, created_at, updated_at "
                "FROM products WHERE barcode = ?",
                (barcode,),
            )
            row = cur.fetchone()
            return _row_to_record(dict(row)) if row else None

    async def upsert(
        self,
        *,
        barcode: str,
        name: str,
        brand: str,
        ingredients_text: str,
        nutrition: Optional[Dict[str, Any]] = None,
        allergens: str = "",
        source: ProductSource = "user",
        verified: bool = False,
    ) -> ProductRecord:
        now = utc_now_iso()
        nutrition_json = json.dumps(nutrition) if nutrition else None
        verified_int = 1 if verified else 0

        with self._lock, self._connect() as conn:
            existing = conn.execute(
                "SELECT verified, source, created_at FROM products WHERE barcode = ?",
                (barcode,),
            ).fetchone()

            if existing:
                # Don't allow an unverified user submission to clobber an already-verified/OFF record
                if (int(existing["verified"]) == 1 or existing["source"] == "openfoodfacts") and source == "user" and not verified:
                    row = conn.execute(
                        "SELECT * FROM products WHERE barcode = ?", (barcode,)
                    ).fetchone()
                    return _row_to_record(dict(row))

                conn.execute(
                    """
                    UPDATE products
                    SET name = ?, brand = ?, ingredients_text = ?, nutrition_json = ?,
                        allergens = ?, source = ?, verified = ?, updated_at = ?
                    WHERE barcode = ?
                    """,
                    (
                        name,
                        brand,
                        ingredients_text,
                        nutrition_json,
                        allergens,
                        source,
                        verified_int,
                        now,
                        barcode,
                    ),
                )
            else:
                conn.execute(
                    """
                    INSERT INTO products (
                        barcode, name, brand, ingredients_text, nutrition_json,
                        allergens, source, verified, created_at, updated_at
                    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
                    """,
                    (
                        barcode,
                        name,
                        brand,
                        ingredients_text,
                        nutrition_json,
                        allergens,
                        source,
                        verified_int,
                        now,
                        now,
                    ),
                )
            conn.commit()
            row = conn.execute(
                "SELECT * FROM products WHERE barcode = ?", (barcode,)
            ).fetchone()
            return _row_to_record(dict(row))


class TursoProductRepository(ProductRepository):
    """
    Turso (libSQL) HTTP v2 pipeline repository for persistent storage on Hugging Face Spaces.
    Uses standard HTTPS (`httpx`), zero C extensions required.
    """

    backend_name = "turso"

    def __init__(self, database_url: str, auth_token: str) -> None:
        url = database_url.strip().rstrip("/")
        if url.startswith("libsql://"):
            url = "https://" + url[len("libsql://") :]
        self.pipeline_url = f"{url}/v2/pipeline"
        self.auth_token = auth_token.strip()

    @staticmethod
    def _encode_arg(val: Any) -> Dict[str, Any]:
        if val is None:
            return {"type": "null"}
        if isinstance(val, bool):
            return {"type": "integer", "value": "1" if val else "0"}
        if isinstance(val, int):
            return {"type": "integer", "value": str(val)}
        if isinstance(val, float):
            return {"type": "float", "value": val}
        return {"type": "text", "value": str(val)}

    async def _execute(self, sql: str, args: tuple[Any, ...] = ()) -> list[Dict[str, Any]]:
        payload = {
            "requests": [
                {
                    "type": "execute",
                    "stmt": {
                        "sql": sql,
                        "args": [self._encode_arg(a) for a in args],
                    },
                },
                {"type": "close"},
            ]
        }
        headers = {
            "Authorization": f"Bearer {self.auth_token}",
            "Content-Type": "application/json",
        }
        async with httpx.AsyncClient(timeout=10.0) as client:
            resp = await client.post(self.pipeline_url, json=payload, headers=headers)
            resp.raise_for_status()
            data = resp.json()

        first = data.get("results", [{}])[0]
        if first.get("type") == "error":
            err_msg = first.get("error", {}).get("message", "Turso SQL execution error")
            raise RuntimeError(err_msg)

        result = first.get("response", {}).get("result", {})
        cols = [c.get("name") for c in result.get("cols", [])]
        rows_out: list[Dict[str, Any]] = []
        for raw_row in result.get("rows", []):
            row_dict: Dict[str, Any] = {}
            for col_name, cell in zip(cols, raw_row):
                cell_type = cell.get("type")
                if cell_type == "null":
                    row_dict[col_name] = None
                elif cell_type == "integer":
                    row_dict[col_name] = int(cell.get("value", 0))
                else:
                    row_dict[col_name] = cell.get("value")
            rows_out.append(row_dict)
        return rows_out

    async def init(self) -> None:
        await self._execute(SCHEMA_SQL.strip())

    async def get_by_barcode(self, barcode: str) -> Optional[ProductRecord]:
        rows = await self._execute(
            "SELECT barcode, name, brand, ingredients_text, nutrition_json, "
            "allergens, source, verified, created_at, updated_at "
            "FROM products WHERE barcode = ?",
            (barcode,),
        )
        return _row_to_record(rows[0]) if rows else None

    async def upsert(
        self,
        *,
        barcode: str,
        name: str,
        brand: str,
        ingredients_text: str,
        nutrition: Optional[Dict[str, Any]] = None,
        allergens: str = "",
        source: ProductSource = "user",
        verified: bool = False,
    ) -> ProductRecord:
        existing = await self.get_by_barcode(barcode)
        if existing and (existing.verified or existing.source == "openfoodfacts") and source == "user" and not verified:
            return existing

        now = utc_now_iso()
        created_at = existing.created_at if existing else now
        nutrition_json = json.dumps(nutrition) if nutrition else None
        verified_int = 1 if verified else 0

        await self._execute(
            """
            INSERT INTO products (
                barcode, name, brand, ingredients_text, nutrition_json,
                allergens, source, verified, created_at, updated_at
            ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
            ON CONFLICT(barcode) DO UPDATE SET
                name = excluded.name,
                brand = excluded.brand,
                ingredients_text = excluded.ingredients_text,
                nutrition_json = excluded.nutrition_json,
                allergens = excluded.allergens,
                source = excluded.source,
                verified = excluded.verified,
                updated_at = excluded.updated_at
            """,
            (
                barcode,
                name,
                brand,
                ingredients_text,
                nutrition_json,
                allergens,
                source,
                verified_int,
                created_at,
                now,
            ),
        )
        saved = await self.get_by_barcode(barcode)
        if not saved:
            raise RuntimeError("Failed to read back saved product from Turso")
        return saved


def create_repository_from_env() -> ProductRepository:
    """Factory selecting Turso when configured, otherwise local SQLite."""
    turso_url = os.getenv("TURSO_DATABASE_URL", "").strip()
    turso_token = os.getenv("TURSO_AUTH_TOKEN", "").strip()
    if turso_url and turso_token:
        return TursoProductRepository(turso_url, turso_token)

    default_sqlite = str(Path(__file__).resolve().parent / "products.db")
    sqlite_path = os.getenv("SQLITE_DB_PATH", default_sqlite).strip() or default_sqlite
    return SQLiteProductRepository(sqlite_path)
