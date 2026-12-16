# coding: utf-8

from sqlalchemy import Boolean, Column, DateTime, ForeignKey, Integer, Numeric, String, func
from sqlalchemy.ext.declarative import declarative_base
from sqlalchemy.dialects.postgresql import ARRAY, UUID

Base = declarative_base()
metadata = Base.metadata


class User(Base):
    __tablename__ = 'app_user'

    id = Column(Integer, primary_key=True, autoincrement=True)
    email = Column(String)
    full_name = Column(String)
    password = Column(String)
    permission_level = Column(Integer)
    disabled = Column(Boolean)


class Offer(Base):
    __tablename__ = 'app_offer'

    id = Column(Integer, primary_key=True, autoincrement=True)
    name = Column(String)
    subtitle = Column(String)
    description = Column(String)
    url_slug = Column(String)
    last_edit = Column(DateTime(True))
    last_edited_by = Column(Integer, ForeignKey('app_user.id', ondelete='SET NULL', onupdate='CASCADE'))
    last_check = Column(DateTime(True))
    last_checked_by = Column(Integer, ForeignKey('app_user.id', ondelete='SET NULL', onupdate='CASCADE'))
    # Human / provider verification only. The automated check never writes these,
    # which is what keeps "Mensch geprüft" from being diluted by a machine pass.
    last_check_kind = Column(String)  # human_edit|human|provider

    # Automated check. Two columns, two jobs:
    #   last_ai_check   - content really was compared against the source. Feeds
    #                     the "KI geprüft" coverage tier.
    #   last_ai_attempt - the checker finished with this offer whatever the
    #                     outcome, including skips. Scheduling only: it is what
    #                     makes consecutive "oldest first" runs advance instead
    #                     of picking the same offers again.
    last_ai_check = Column(DateTime(True))
    last_ai_check_run_id = Column(Integer, ForeignKey('app_check_run.id', ondelete='SET NULL', onupdate='CASCADE'))
    last_ai_attempt = Column(DateTime(True))
    address = Column(String)
    street = Column(String)
    city = Column(String)
    zip_code = Column(String)
    district = Column(String)
    contact_person = Column(String)
    email = Column(String)
    telephone = Column(String)
    telephone_mobile = Column(String)
    website = Column(String)
    barrier_free = Column(String)
    opening_hours = Column(String)
    cost = Column(String)
    provider = Column(String)
    life_phase = Column(ARRAY(String, dimensions=1))
    information_source = Column(String)
    internal_email = Column(String)
    longitude = Column(String)
    latitude = Column(String)
    external_email = Column(String)
    external_name = Column(String)


class OfferToCategory(Base):
    __tablename__ = 'app_offer_to_category'

    id = Column(Integer, primary_key=True, autoincrement=True)
    offer_id = Column(Integer, ForeignKey('app_offer.id', ondelete='CASCADE', onupdate='CASCADE'), nullable=False)
    category_id = Column(Integer, ForeignKey('app_category.id', ondelete='CASCADE', onupdate='CASCADE'), nullable=False)


class Category(Base):
    __tablename__ = 'app_category'

    id = Column(Integer, primary_key=True, autoincrement=True)
    name = Column(String)
    url_slug = Column(String)
    description = Column(String)


class CategoryLink(Base):
    __tablename__ = 'app_category_link'

    id = Column(Integer, primary_key=True, autoincrement=True)
    parent_category = Column(Integer, ForeignKey('app_category.id', ondelete='CASCADE', onupdate='CASCADE'))
    child_category = Column(Integer, ForeignKey('app_category.id', ondelete='CASCADE', onupdate='CASCADE'))


class DeletionRequest(Base):
    __tablename__ = 'app_deletion_request'

    id = Column(Integer, primary_key=True, autoincrement=True)
    offer_id = Column(Integer, ForeignKey('app_offer.id', ondelete='CASCADE', onupdate='CASCADE'))
    created = Column(DateTime(True))

    reason = Column(String)
    external_email = Column(String)
    external_name = Column(String)
    email_secret = Column(String)
    email_confirmed = Column(Boolean)


class Edit(Base):
    __tablename__ = 'app_edit'

    id = Column(Integer, primary_key=True, autoincrement=True)
    offer_id = Column(Integer, ForeignKey('app_offer.id', ondelete='CASCADE', onupdate='CASCADE'), nullable=True)
    created = Column(DateTime(True))
    created_by = Column(Integer, ForeignKey('app_user.id', ondelete='SET NULL', onupdate='CASCADE'), nullable=True)
    associated_categories = Column(ARRAY(Integer, dimensions=1))

    name = Column(String)
    subtitle = Column(String)
    description = Column(String)
    url_slug = Column(String)
    address = Column(String)
    street = Column(String)
    city = Column(String)
    zip_code = Column(String)
    district = Column(String)
    contact_person = Column(String)
    email = Column(String)
    telephone = Column(String)
    telephone_mobile = Column(String)
    website = Column(String)
    barrier_free = Column(String)
    opening_hours = Column(String)
    cost = Column(String)
    provider = Column(String)
    life_phase = Column(ARRAY(String, dimensions=1))
    information_source = Column(String)
    internal_email = Column(String)
    longitude = Column(String)
    latitude = Column(String)
    external_email = Column(String)
    external_name = Column(String)
    email_secret = Column(String)
    email_confirmed = Column(Boolean)


class SearchHistory(Base):
    __tablename__ = 'app_search_history'

    id = Column(Integer, primary_key=True, autoincrement=True)

    search_term = Column(String)
    city = Column(String)
    perimeter = Column(String)
    life_phase = Column(String)
    fitting_offers_count = Column(Integer)
    fitting_categories_count = Column(Integer)
    time = Column(DateTime(True))


class UserRights(Base):
    __tablename__ = 'app_user_rights'

    id = Column(Integer, primary_key=True, autoincrement=True)
    user_id = Column(Integer, ForeignKey('app_user.id', ondelete='CASCADE', onupdate='CASCADE'), nullable=False)
    category_id = Column(Integer, ForeignKey('app_category.id', ondelete='CASCADE', onupdate='CASCADE'), nullable=False)


class ReviewCampaign(Base):
    __tablename__ = 'app_review_campaign'

    id = Column(Integer, primary_key=True, autoincrement=True)
    name = Column(String, nullable=False)
    created_at = Column(DateTime(True), server_default=func.now())
    total_sent = Column(Integer, default=0)
    status = Column(String, nullable=False, default='draft')


class ReviewEmail(Base):
    __tablename__ = 'app_review_email'

    id = Column(Integer, primary_key=True, autoincrement=True)
    campaign_id = Column(Integer, ForeignKey('app_review_campaign.id', ondelete='CASCADE', onupdate='CASCADE'), nullable=False)
    offer_id = Column(Integer, ForeignKey('app_offer.id', ondelete='SET NULL', onupdate='CASCADE'), nullable=True)
    recipient_email = Column(String, nullable=False)
    sent_at = Column(DateTime(True), nullable=True)
    opened_at = Column(DateTime(True), nullable=True)
    tracking_token = Column(UUID(as_uuid=True), unique=True, nullable=False)
    clicked_at = Column(DateTime(True), nullable=True)
    confirmed_at = Column(DateTime(True), nullable=True)
    edit_submitted_at = Column(DateTime(True), nullable=True)
    is_test = Column(Boolean, nullable=False, default=False)

class OfferSource(Base):
    """A checkable URL belonging to an offer.

    Backfilled from app_offer.website / app_offer.information_source. This is
    checking infrastructure only - the offer's own columns remain the
    public-facing values, so the frontend and app_edit are unaffected.
    """
    __tablename__ = 'app_offer_source'

    id = Column(Integer, primary_key=True, autoincrement=True)
    offer_id = Column(Integer, ForeignKey('app_offer.id', ondelete='CASCADE', onupdate='CASCADE'), nullable=False)
    url = Column(String)
    label = Column(String)
    kind = Column(String, nullable=False, default='source')  # website|source|pdf|other
    position = Column(Integer, nullable=False, default=0)

    last_http_status = Column(Integer)
    last_fetch_error = Column(String)
    last_final_url = Column(String)
    last_fetched_at = Column(DateTime(True))
    content_hash = Column(String(64))
    content_hash_at = Column(DateTime(True))
    content_chars = Column(Integer)
    consecutive_failures = Column(Integer, nullable=False, default=0)
    created_at = Column(DateTime(True), server_default=func.now())


class CheckRun(Base):
    """One execution of the data check, with its own budget and status."""
    __tablename__ = 'app_check_run'

    id = Column(Integer, primary_key=True, autoincrement=True)
    name = Column(String, nullable=False)
    created_at = Column(DateTime(True), server_default=func.now())
    created_by = Column(Integer, ForeignKey('app_user.id', ondelete='SET NULL', onupdate='CASCADE'))
    # draft|running|paused_budget|paused_no_credit|cancelling|cancelled|done|failed
    status = Column(String, nullable=False, default='draft')
    mode = Column(String, nullable=False, default='full')  # link_only|full
    model = Column(String)
    scope_description = Column(String)
    only_changed = Column(Boolean, nullable=False, default=True)

    total_items = Column(Integer, nullable=False, default=0)
    processed_items = Column(Integer, nullable=False, default=0)
    flagged_items = Column(Integer, nullable=False, default=0)
    failed_items = Column(Integer, nullable=False, default=0)

    est_cost_usd = Column(Numeric(12, 6), nullable=False, default=0)
    max_cost_usd = Column(Numeric(12, 6))
    spent_usd = Column(Numeric(12, 6), nullable=False, default=0)

    started_at = Column(DateTime(True))
    finished_at = Column(DateTime(True))
    last_error = Column(String)


class CheckItem(Base):
    """One offer inside a run. Per-row status is what makes a run resumable."""
    __tablename__ = 'app_check_item'

    id = Column(Integer, primary_key=True, autoincrement=True)
    run_id = Column(Integer, ForeignKey('app_check_run.id', ondelete='CASCADE', onupdate='CASCADE'), nullable=False)
    offer_id = Column(Integer, ForeignKey('app_offer.id', ondelete='CASCADE', onupdate='CASCADE'), nullable=False)
    status = Column(String, nullable=False, default='pending')  # pending|processing|done|skipped|failed
    skip_reason = Column(String)
    http_summary = Column(String)
    content_changed = Column(Boolean)
    flags_count = Column(Integer, nullable=False, default=0)
    cost_usd = Column(Numeric(12, 6), nullable=False, default=0)
    error = Column(String)
    processed_at = Column(DateTime(True))


class FieldFlag(Base):
    """A machine finding awaiting human review.

    Flags never touch app_offer. A human promotes an accepted flag into an
    app_edit row, which then goes through the existing approval flow.
    """
    __tablename__ = 'app_field_flag'

    id = Column(Integer, primary_key=True, autoincrement=True)
    run_id = Column(Integer, ForeignKey('app_check_run.id', ondelete='SET NULL', onupdate='CASCADE'))
    offer_id = Column(Integer, ForeignKey('app_offer.id', ondelete='CASCADE', onupdate='CASCADE'), nullable=False)
    source_id = Column(Integer, ForeignKey('app_offer_source.id', ondelete='SET NULL', onupdate='CASCADE'))

    field = Column(String, nullable=False)
    # contradicted|source_dead|source_blocked|source_moved|offer_gone
    verdict = Column(String, nullable=False)
    db_value = Column(String)
    found_value = Column(String)
    evidence_quote = Column(String)
    evidence_url = Column(String)
    confidence = Column(Numeric(4, 3))
    reasoning = Column(String)

    status = Column(String, nullable=False, default='open')
    # open      - awaiting review
    # accepted  - promoted into an app_edit or a deletion request
    # rejected  - dismissed by a reviewer
    # acknowledged - seen, nothing to propose (a source that blocks crawlers)
    # resolved  - the problem was gone on a later run, closed by the checker
    # superseded - replaced by a newer finding for the same field
    resolved_by = Column(Integer, ForeignKey('app_user.id', ondelete='SET NULL', onupdate='CASCADE'))
    resolved_at = Column(DateTime(True))
    edit_id = Column(Integer, ForeignKey('app_edit.id', ondelete='SET NULL', onupdate='CASCADE'))
    stage = Column(String, nullable=False, default='verify')  # link|verify
    created_at = Column(DateTime(True), server_default=func.now())


class AiUsage(Base):
    """Per-call token and cost accounting, as reported by OpenRouter."""
    __tablename__ = 'app_ai_usage'

    id = Column(Integer, primary_key=True, autoincrement=True)
    run_id = Column(Integer, ForeignKey('app_check_run.id', ondelete='SET NULL', onupdate='CASCADE'))
    offer_id = Column(Integer, ForeignKey('app_offer.id', ondelete='SET NULL', onupdate='CASCADE'))
    stage = Column(String)
    model = Column(String)
    provider = Column(String)
    generation_id = Column(String)
    prompt_tokens = Column(Integer)
    completion_tokens = Column(Integer)
    cached_tokens = Column(Integer)
    total_tokens = Column(Integer)
    cost_usd = Column(Numeric(12, 6))
    created_at = Column(DateTime(True), server_default=func.now())


class AiSetting(Base):
    """Key/value config so the model can be swapped without a deploy."""
    __tablename__ = 'app_ai_setting'

    key = Column(String, primary_key=True)
    value = Column(String)
    updated_at = Column(DateTime(True), server_default=func.now())


class SourceChange(Base):
    """A proposed change to an offer's checking source, awaiting approval.

    Accepting a finding never modifies a source directly; it creates one of
    these, which is approved in "Änderungen Prüfen" like any other change.
    """
    __tablename__ = 'app_source_change'

    id = Column(Integer, primary_key=True, autoincrement=True)
    offer_id = Column(Integer, ForeignKey('app_offer.id', ondelete='CASCADE', onupdate='CASCADE'), nullable=False)
    source_id = Column(Integer, ForeignKey('app_offer_source.id', ondelete='CASCADE', onupdate='CASCADE'))
    flag_id = Column(Integer, ForeignKey('app_field_flag.id', ondelete='SET NULL', onupdate='CASCADE'))
    change_type = Column(String, nullable=False)  # replace_url | disable
    old_url = Column(String)
    new_url = Column(String)
    reason = Column(String)
    status = Column(String, nullable=False, default='pending')  # pending|applied|rejected
    created_at = Column(DateTime(True), server_default=func.now())
    created_by = Column(Integer, ForeignKey('app_user.id', ondelete='SET NULL', onupdate='CASCADE'))
    resolved_at = Column(DateTime(True))
    resolved_by = Column(Integer, ForeignKey('app_user.id', ondelete='SET NULL', onupdate='CASCADE'))
