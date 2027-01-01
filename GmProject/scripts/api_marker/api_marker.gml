/// @desc Adds a named marker to the timeline.
/// @arg map

function api_marker(map)
{
	var frame, name, previous;
	frame = value_get_real(map[?"frame"], null)
	name = value_get_string(map[?"name"])

	if (frame = null || frame < 0 || name = "")
		return api_error("The marker needs a frame and a name")

	previous = timeline_marker
	api_seek(frame)
	action_tl_marker_new()
	action_tl_marker_edit(name, clamp(round(value_get_real(map[?"color"], 0)), 0, 8))
	api_seek(previous)
}
