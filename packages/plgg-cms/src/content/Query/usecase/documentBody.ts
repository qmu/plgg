import {
  type InvalidError,
  type Defect,
  type PromisedResult,
  type Result,
  type SoftStr,
  proc,
  ok,
  cast,
  asRawObj,
  asSoftStr,
  forProp,
} from "plgg";
import {
  type Db,
  type SqlError,
  sql,
  query,
  decodeRows,
} from "plgg-sql";

type ChunkText = Readonly<{ text: SoftStr }>;

const asChunkText = (
  row: unknown,
): Result<ChunkText, InvalidError> =>
  cast(row, asRawObj, forProp("text", asSoftStr));

/**
 * A document's indexed text, section by section in reading
 * order, joined into one body. The index keeps no other copy
 * of the page, so this is what a reader (or an agent) gets
 * as the article's body.
 */
export const documentBody =
  (db: Db) =>
  (
    documentId: number,
  ): PromisedResult<
    SoftStr,
    SqlError | InvalidError | Defect
  > =>
    proc(
      query(db)(
        sql`SELECT text FROM chunks WHERE document_id = ${documentId} ORDER BY ordinal`,
      ),
      decodeRows(asChunkText),
      (rows: ReadonlyArray<ChunkText>) =>
        ok(
          rows
            .map((r: ChunkText) => r.text)
            .join("\n\n"),
        ),
    );
