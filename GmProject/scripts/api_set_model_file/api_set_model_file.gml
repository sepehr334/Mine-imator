/// @arg resource

function api_set_model_file(res)
{
	var tl = tl_edit;
	if (temp_edit.model = res)
		return 0

	action_lib_model(res)
	api_select(tl)
}
