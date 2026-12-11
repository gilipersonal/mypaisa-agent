"""MA-388: the tabs a reader has on Home (ARCHITECTURE §4.5, Views; home-slice-design S1). The household's owner or an
admin has a tab for every member who is not a viewer; a member has their own and one for each other non-viewer who
shares detail; a viewer one for each non-viewer who shares detail. Viewers never have a tab; the order is the
members'."""

from mypaisa_agent.domain.access import tabs
from mypaisa_agent.domain.members import Member, Role
from tests.household import ARUN, GUEST, HOUSEHOLD, KABIR, MEERA, PRIYA


def test_ma388_ac3_the_owner_and_an_admin_have_a_tab_for_every_member_who_is_not_a_viewer() -> None:
    assert tabs(ARUN, HOUSEHOLD) == ("arun", "priya", "meera", "kabir")
    assert tabs(PRIYA, HOUSEHOLD) == ("arun", "priya", "meera", "kabir")


def test_ma388_ac3_a_member_has_their_own_tab_and_one_for_each_member_who_shares() -> None:
    assert tabs(MEERA, HOUSEHOLD) == ("meera", "kabir")
    assert tabs(KABIR, HOUSEHOLD) == ("kabir",)


def test_ma388_ac3_a_viewer_has_a_tab_only_for_members_who_share_and_is_never_one() -> None:
    assert tabs(GUEST, HOUSEHOLD) == ("kabir",)
    sharing_viewer = Member(member_id="watcher", role=Role.VIEWER, share_detail=True)
    assert "watcher" not in tabs(ARUN, (*HOUSEHOLD, sharing_viewer))
    assert tabs(sharing_viewer, (*HOUSEHOLD, sharing_viewer)) == ("kabir",)


def test_ma388_ac3_tabs_follow_the_members_order() -> None:
    shares = Member(member_id="asha", role=Role.ADMIN, share_detail=True)
    assert tabs(MEERA, (KABIR, MEERA, shares)) == ("kabir", "meera", "asha")
    assert tabs(ARUN, tuple(reversed(HOUSEHOLD))) == ("kabir", "meera", "priya", "arun")
    assert tabs(MEERA, ()) == ()
