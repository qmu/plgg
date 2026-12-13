import {
  type Option,
  type SoftStr,
  isSome,
  none,
  matchResult,
} from "plgg";
import {
  type RpcRequest,
  type RpcResponse,
  rpcErr,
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
          ? dispatch(req).then(serializeResponse)
          : Promise.resolve(none()),
    )(parseRequestFrame(line));
