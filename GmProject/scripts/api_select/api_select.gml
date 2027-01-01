/// @desc Selects a single timeline without any of its keyframes.
/// @arg timeline

function api_select(tl)
{
	tl_deselect_all()

	if (tl != null)
		with (tl)
			tl_select()

	app_update_tl_edit()
}
