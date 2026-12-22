-- Allow discounts/negative custom lines, preserve positive quantities and
-- the existing non-negative invoice total constraint.
ALTER TABLE public.invoice_lines
  DROP CONSTRAINT invoice_lines_unit_price_check;
