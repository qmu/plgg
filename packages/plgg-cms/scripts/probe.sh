#!/usr/bin/env bash
set -euo pipefail
endpoint=${1:?supply the HTTPS MCP endpoint}
version=2026-07-28
rpc() {
  local method=$1 name=${2:-} args=${3:-'{}'}
  local headers=(-H 'Content-Type: application/json' -H 'Accept: application/json, text/event-stream'
    -H "Mcp-Method: $method" -H "MCP-Protocol-Version: $version")
  if [[ -n $name ]]; then headers+=(-H "Mcp-Name: $name"); fi
  jq -cn --arg method "$method" --arg name "$name" --arg version "$version" --argjson args "$args" '
    {jsonrpc:"2.0", id:1, method:$method, params:({_meta:{
      "io.modelcontextprotocol/protocolVersion":$version,
      "io.modelcontextprotocol/clientInfo":{name:"probe",version:"1"},
      "io.modelcontextprotocol/clientCapabilities":{}
    }} + (if $name == "" then {} else {name:$name,arguments:$args} end))}' |
    curl -fsS --max-time 10 "${headers[@]}" --data-binary @- "$endpoint" |
    jq -ce 'select(.id == 1) | .result | select(. != null and .isError != true)'
}
rpc server/discover | jq -e --arg v "$version" '.supportedVersions | index($v) != null'
rpc tools/list | jq -e '[.tools[].name] | sort == ["get_article","list_collections","search_content"]'
for lang in ja en; do
  query=${PROBE_QUERY_JA:-会社概要}
  if [[ $lang == en ]]; then query=${PROBE_QUERY_EN:-software}; fi
  hit=$(rpc tools/call search_content "$(jq -cn --arg q "$query" '{query:$q,limit:50}')" |
    jq -ce --arg lang "$lang" 'first(.structuredContent.results[] | select(.lang == $lang))')
  rpc tools/call get_article "$(jq -c '{collection,path}' <<< "$hit")" |
    jq -e --argjson hit "$hit" '.structuredContent | select(.url == $hit.url and (.body | length) > 0) | {lang,title,url}'
done
