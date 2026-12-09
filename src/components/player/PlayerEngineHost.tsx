import { FlatTransport } from './FlatTransport';

export function PlayerEngineHost({ large = false }: { large?: boolean } = {}) {
  return <FlatTransport large={large} />;
}
