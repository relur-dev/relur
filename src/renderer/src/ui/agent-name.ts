import { AGENTS } from '@shared/agents';
import { createContext, useContext } from 'react';

/** The name of the shown workspace's agent (spec §22): "Claude", "Antigravity". */
export const AgentNameContext = createContext<string>(AGENTS.claude.short);
export const useAgentName = () => useContext(AgentNameContext);
