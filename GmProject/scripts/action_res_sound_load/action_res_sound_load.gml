/// @arg filename

function action_res_sound_load(fn)
{
	if (history_undo)
	{
		with (history_data)
			history_destroy_loaded()
	}
	else
	{
		var res, idseed;
		idseed = save_id_seed // Keep the id of the resource on redo
		
		if (history_redo)
			fn = history_data.filename
		
		res = new_res(fn, e_res_type.SOUND)
		res.loaded = true
		with (res)
			res_load()
		
		if (!history_redo && !res.replaced)
		{
			with (history_set(action_res_sound_load))
			{
				filename = fn
				save_save_id_seed = idseed
				history_save_loaded()
			}
		}
	}
	
	project_reset_loaded()
	project_update_counts()
}
