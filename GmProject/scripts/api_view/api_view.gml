/// @desc Moves the work camera, which is used when the project has no active camera.
/// @arg map

function api_view(map)
{
	var focus = api_get_vec3(map[?"focus"], null);
	if (api_error_text != "")
		return null

	if (focus != null)
	{
		cam_work_focus = focus
		cam_work_focus_last = point3D_copy(focus)
	}

	cam_work_focus_tl = null
	cam_work_roll = 0
	cam_work_angle_xy = value_get_real(map[?"angle_xy"], cam_work_angle_xy)
	cam_work_angle_z = clamp(value_get_real(map[?"angle_z"], cam_work_angle_z), -89, 89)
	cam_work_zoom = clamp(value_get_real(map[?"zoom"], cam_work_zoom), 1, 100000)
	cam_work_angle_goal_xy = cam_work_angle_xy
	cam_work_angle_goal_z = cam_work_angle_z
	cam_work_zoom_goal = cam_work_zoom
	cam_work_angle_look_xy = cam_work_angle_xy
	cam_work_angle_goal_look_xy = cam_work_angle_xy
	cam_work_angle_look_z = -cam_work_angle_z
	cam_work_angle_goal_look_z = -cam_work_angle_z
	cam_work_angle_look_off_xy = 0
	cam_work_angle_look_off_z = 0
	camera_work_set_from()

	render_samples = -1
	view_changed()
}
