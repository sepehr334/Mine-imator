/// @arg map

function api_remove_object(map)
{
	var tl = api_find_timeline(map[?"id"]);
	if (tl = null)
		return null

	if (tl.part_of != null)
		return api_error("Body parts can't be removed")

	api_select(tl)
	list_item_value = null
	action_tl_remove()
}
