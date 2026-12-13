import { ProviderRegistry } from './registry';
import type { ProviderDefinition } from './types';
import type { AIProviderAdapter } from './adapters/BaseAdapter';

/** Legacy entry point. Credentials are supplied per request, not to adapter constructors. */
export class ProviderResolver {
  static resolve(provider: ProviderDefinition, _apiKey: string): AIProviderAdapter {
    return ProviderRegistry.resolveAdapter(provider);
  }
}
