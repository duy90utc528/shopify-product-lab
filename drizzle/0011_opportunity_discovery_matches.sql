CREATE INDEX opportunity_cases_archived_candidate
  ON opportunity_cases (
    owner_key,
    lower(json_extract(snapshot, '$.discoveryEvidence.candidate')),
    archived_at DESC,
    case_id DESC
  )
  WHERE archived_at IS NOT NULL
    AND json_type(snapshot, '$.discoveryEvidence.candidate')='text';
