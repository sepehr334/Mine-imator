/// @desc Selects a single timeline and optionally some keyframes. This is a step in the history, since undoing other actions depends on the selection.
/// @arg timeline
/// @arg [keyframes]

function api_select(tl, keyframes = [])
{
	if (history_undo)
	{
		with (history_data)
			history_restore_tl_select()
	}
	else if (history_redo)
	{
		with (history_data)
			history_restore_tl_select_new()
	}
	else
	{
		// Already selected
		if (array_length(keyframes) = 0)
		{
			if (tl = null && tl_edit_amount = 0)
				return 0
			
			if (tl != null && tl_edit_amount = 1 && tl_edit = tl && tl.keyframe_select = null)
			{
				app_update_tl_edit()
				return 0
			}
		}
		
		var hobj = history_set(api_select);
		with (hobj)
			history_save_tl_select()
		
		tl_deselect_all()
		
		if (tl != null)
			with (tl)
				tl_select()
		
		for (var k = 0; k < array_length(keyframes); k++)
			tl_keyframe_select(keyframes[k])
		
		with (hobj)
			history_save_tl_select_new()
	}
	
	app_update_tl_edit()
}
