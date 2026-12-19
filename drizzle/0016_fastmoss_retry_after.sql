CREATE TABLE fastmoss_retry_after (
  feed TEXT PRIMARY KEY NOT NULL CHECK (feed IN ('new', 'top', 'products', 'videos', 'product_videos', 'creators', 'quota')),
  retry_ms INTEGER NOT NULL
);
