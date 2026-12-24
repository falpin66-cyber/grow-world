import test from "node:test";import assert from "node:assert/strict";import{parseChatCommand,dispatchChatCommand}from"../src/systems/ChatCommandRouter.js";
test("parses slash commands",()=>{assert.deepEqual(parseChatCommand("/find dirt 2"),{name:"find",args:["dirt","2"],raw:"/find dirt 2"});});
test("ordinary chat is untouched and known commands dispatch",()=>{assert.equal(parseChatCommand("hello"),null);assert.equal(dispatchChatCommand("/help",{help:()=>42}).result,42);assert.equal(dispatchChatCommand("/unknown",{}).known,false);});
