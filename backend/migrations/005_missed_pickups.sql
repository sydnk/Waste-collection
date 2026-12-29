ALTER TABLE pickup_requests
  DROP CHECK ck_pickup_status,
  ADD CONSTRAINT ck_pickup_status
  CHECK (status IN ('pending', 'assigned', 'en_route', 'arrived', 'collected', 'missed', 'issue', 'cancelled'));
