import {
  type Option,
  type SoftStr,
  isSome,
  none,
  matchResult,
  isErr,
  tryCatch,
} from "plgg";
import {
  type RpcRequest,
  type RpcResponse,
  rpcErr,
  rpcError,
  INTERNAL_ERROR,
} from "plgg-mcp/Rpc/model/RpcMessage";
import { type RpcFrameError } from "plgg-mcp/domain/usecase/parseFrame";
import { parseRequestFrame } from "plgg-mcp/Rpc/usecase/parseRequest";
import { serializeResponse } from "plgg-mcp/Rpc/usecase/serializeResponse";

/** Decode one frame and dispatch identified requests only. */
export const handleFrame =
  (
    dispatch: (
      req: RpcRequest,
    ) => Promise<RpcResponse>,
  ) =>
  (line: SoftStr): Promise<Option<SoftStr>> =>
    matchResult<
      RpcRequest,
      RpcFrameError,
      Promise<Option<SoftStr>>
    >(
      (e: RpcFrameError) =>
        Promise.resolve(
          serializeResponse(rpcErr(e.id, e)),
        ),
      (req: RpcRequest) =>
        isSome(req.id)
          ? tryCatch(async () => dispatch(req))(
              undefined,
            ).then((result) =>
              serializeResponse(
                isErr(result)
                  ? rpcErr(
                      req.id,
                      rpcError(
                        INTERNAL_ERROR,
                        "Internal error",
                      ),
                    )
                  : result.content,
              ),
            )
          : Promise.resolve(none()),
    )(parseRequestFrame(line));
