/// @desc Sets whether the selected object is visible in a renderer.
/// @arg renderer
/// @arg enabled

function api_set_visible(renderer, enabled)
{
	var edit = renderer_edit;
	renderer_edit = renderer
	action_tl_mode_visible(enabled)
	renderer_edit = edit
	render_world_changed()
}
