/// @arg enabled

function api_set_ghost(enabled)
{
	if (tl_edit.ghost != enabled)
		action_tl_ghost(tl_edit)
}
