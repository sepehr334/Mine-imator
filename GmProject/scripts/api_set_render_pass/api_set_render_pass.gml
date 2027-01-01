/// @arg name

function api_set_render_pass(name)
{
	action_project_render_pass(ds_list_find_index(render_pass_list, name))
}
