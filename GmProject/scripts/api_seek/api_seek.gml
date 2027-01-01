/// @desc Moves the timeline marker and updates the animation.
/// @arg frame

function api_seek(frame)
{
	action_tl_play_break()
	timeline_marker = max(0, round(frame))
	app_update_animate()
}
