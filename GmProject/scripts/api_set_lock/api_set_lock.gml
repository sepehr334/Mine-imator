/// @arg enabled

function api_set_lock(enabled)
{
	if (tl_edit.lock != enabled)
		action_tl_lock(tl_edit)
}
