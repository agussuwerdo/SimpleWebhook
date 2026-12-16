export interface Endpoint {
  id: string;
  name: string;
  slug: string;
  response_status: number;
  response_body: string;
  response_content_type: string;
  created_at: string;
  request_count?: number;
  last_request_at?: string | null;
}

export interface RequestSummary {
  seq: number;
  id: string;
  method: string;
  path: string;
  content_type: string | null;
  size: number;
  ip: string | null;
  created_at: string;
  preview: string;
}

export interface RequestDetail extends Omit<RequestSummary, 'preview'> {
  query: Record<string, string | string[]>;
  headers: Record<string, string | string[]>;
  body: string;
}
