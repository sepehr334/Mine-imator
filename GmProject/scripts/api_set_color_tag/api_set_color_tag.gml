/// @arg color

function api_set_color_tag(color)
{
	list_item_value = null

	if (color < 0)
		action_tl_color_tag(null)
	else
		action_tl_color_tag(color)
}
