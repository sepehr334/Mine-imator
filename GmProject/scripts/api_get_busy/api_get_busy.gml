/// @desc Returns why requests can't run right now, or an empty string.

function api_get_busy()
{
	if (window_state = "export_movie" || window_state = "export_image")
		return "rendering"

	if (window_state = "world_import")
		return "world_import"

	if (window_state = "startup")
		return "home_screen"

	if (window_state != "")
		return "loading"

	if (popup_current != null)
	{
		if (popup_current = popup_loading)
			return "loading"

		if (popup_current = popup_welcome || popup_current = popup_startup)
			return "home_screen"

		return "popup"
	}

	if (window_busy != "" || place_build || place_selection || window_place)
		return "user_action"

	return ""
}
